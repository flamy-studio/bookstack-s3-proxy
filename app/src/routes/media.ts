import type { FastifyInstance, FastifyReply } from 'fastify';
import { Readable } from 'node:stream';
import { normalizePath, isAllowedPath, pathToS3Key } from '../utils/path.js';
import { applyS3Headers, isNotModified, ifRangeMatches, parseRangeHeader } from '../utils/headers.js';
import { headObject, getObject, S3NotFoundError, S3TimeoutError } from '../services/s3.js';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

function fail(reply: FastifyReply, status: number, error: string) {
  for (const name of ['Content-Type', 'Content-Length', 'Content-Encoding', 'Content-Disposition', 'ETag', 'Last-Modified', 'Accept-Ranges']) reply.removeHeader(name);
  return reply.header('Cache-Control', 'no-store').status(status).send({error});
}
export async function mediaRoutes(app: FastifyInstance): Promise<void> {
  app.all('/uploads/*', async (req, reply) => {
    const method = req.method;
    if (method !== 'GET' && method !== 'HEAD') return fail(reply.header('Allow', 'GET, HEAD'), 405, 'Method Not Allowed');
    const path = normalizePath((req.raw.url ?? '').split('?')[0]);
    if (!path || !isAllowedPath(path)) return fail(reply, 403, 'Forbidden');
    const key = pathToS3Key(path);
    const rangeHeader = config.mediaEnableRange ? req.headers.range : undefined;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stream: Readable | undefined;
    let timedOut = false;
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      reply.raw.off('close', onClose);
      reply.raw.off('finish', cleanup);
    };
    const onClose = () => {
      if (!reply.raw.writableFinished) { controller.abort(); stream?.destroy(); }
      cleanup();
    };
    reply.raw.once('close', onClose);
    reply.raw.once('finish', cleanup);
    try {
      const conditional = req.headers['if-none-match'] !== undefined || req.headers['if-modified-since'] !== undefined;
      const meta = method === 'HEAD' || conditional || rangeHeader ? await headObject(key, controller.signal) : undefined;
      if (meta && isNotModified(req.headers, meta)) {
        applyS3Headers(reply, meta);
        reply.removeHeader('Content-Length');
        return reply.status(304).send();
      }
      if (method === 'HEAD' && meta) {
        applyS3Headers(reply, meta);
        return reply.status(200).send();
      }
      let range: ReturnType<typeof parseRangeHeader> = null;
      if (rangeHeader && meta && ifRangeMatches(req.headers['if-range'], meta)) {
        range = parseRangeHeader(rangeHeader, meta.ContentLength ?? 0);
        if (!range) return fail(reply.header('Content-Range', `bytes */${meta.ContentLength ?? 0}`), 416, 'Range Not Satisfiable');
      }
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        stream?.destroy(Object.assign(new Error('S3 stream deadline exceeded'), {statusCode: 504}));
      }, config.streamTimeoutMs);
      timer.unref();
      const obj = await getObject(key, {rangeHeader: range ? `bytes=${range.start}-${range.end}` : undefined, ifMatch: range ? meta?.ETag : undefined, signal: controller.signal});
      if (obj.Body instanceof Readable) stream = obj.Body;
      if (!stream) throw new Error('Unexpected S3 body type');
      if (controller.signal.aborted) { stream.destroy(); throw new Error('Request aborted'); }
      if (range) {
        const expected = `bytes ${range.start}-${range.end}/${meta!.ContentLength}`;
        if (obj.$metadata.httpStatusCode !== 206 || obj.ContentRange !== expected || obj.ContentLength !== range.end - range.start + 1 || (meta?.ETag && obj.ETag !== meta.ETag)) {
          stream.destroy();
          return fail(reply, 502, 'Invalid upstream range response');
        }
        reply.header('Content-Range', expected);
      }
      applyS3Headers(reply, obj);
      // Fastify owns headers, status, backpressure and the HTTP lifecycle.
      return reply.status(range ? 206 : 200).send(stream);
    } catch (err) {
      stream?.destroy();
      if (reply.raw.destroyed) { cleanup(); return; }
      if (reply.raw.headersSent) { reply.raw.destroy(); return; }
      cleanup();
      const status = timedOut || err instanceof S3TimeoutError ? 504 : err instanceof S3NotFoundError ? 404 : 502;
      // Do not log upstream messages, keys or credentials.
      logger.warn({req_id: req.id, status, error_type: err instanceof Error ? err.name : 'UnknownError'}, 'Media request failed');
      return fail(reply, status, status === 404 ? 'Not Found' : status === 504 ? 'Gateway Timeout' : 'Bad Gateway');
    }
  });
}
