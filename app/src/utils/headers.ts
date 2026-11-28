import type { FastifyReply } from 'fastify';
import type { HeadObjectCommandOutput, GetObjectCommandOutput } from '@aws-sdk/client-s3';
import { config } from '../config.js';
type S3Meta = HeadObjectCommandOutput | GetObjectCommandOutput;
type Headers = Record<string, string | string[] | undefined>;

export function applyS3Headers(reply: FastifyReply, meta: S3Meta): void {
  reply.header('Content-Type', meta.ContentType || 'application/octet-stream');
  if (meta.ContentLength !== undefined) reply.header('Content-Length', String(meta.ContentLength));
  if (meta.ContentEncoding) reply.header('Content-Encoding', meta.ContentEncoding);
  if (meta.ContentDisposition) reply.header('Content-Disposition', meta.ContentDisposition);
  if (config.mediaEnableEtag && meta.ETag) reply.header('ETag', meta.ETag);
  if (meta.LastModified) reply.header('Last-Modified', meta.LastModified.toUTCString());
  reply.header('Cache-Control', config.mediaCacheControl);
  if (config.mediaEnableRange) reply.header('Accept-Ranges', 'bytes');
  reply.header('X-Content-Type-Options', 'nosniff');
  // Objects are untrusted documents; isolate direct navigation to active content.
  reply.header('Content-Security-Policy', "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'");
  reply.header('Referrer-Policy', 'no-referrer');
}
function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value.join(',') : value;
}
function dateMatches(value: string, modified?: Date): boolean {
  const time = Date.parse(value);
  return Boolean(modified && Number.isFinite(time) && Math.floor(modified.getTime() / 1000) * 1000 <= time);
}
export function isNotModified(headers: Headers, meta: S3Meta): boolean {
  const inm = headerValue(headers['if-none-match']);
  // If-None-Match takes precedence even when no tag matches.
  if (inm !== undefined) {
    if (inm.trim() === '*') return true;
    if (!config.mediaEnableEtag || !meta.ETag) return false;
    const tags = inm.match(/(?:W\/)?"[\x21\x23-\x7e\x80-\xff]*"/g) ?? [];
    return tags.some(tag => tag.replace(/^W\//, '') === meta.ETag!.replace(/^W\//, ''));
  }
  const ims = headerValue(headers['if-modified-since']);
  return ims !== undefined && dateMatches(ims, meta.LastModified);
}
export function ifRangeMatches(value: string | string[] | undefined, meta: S3Meta): boolean {
  if (value === undefined) return true;
  if (Array.isArray(value)) return false;
  if (value.startsWith('W/')) return false;
  if (value.startsWith('"')) return config.mediaEnableEtag && value === meta.ETag;
  const time = Date.parse(value);
  return Boolean(meta.LastModified && Number.isFinite(time) && Math.floor(meta.LastModified.getTime() / 1000) * 1000 === time);
}
export function parseRangeHeader(value: string | undefined, totalSize: number): {start: number; end: number; suffix: boolean} | null {
  if (!value || !config.mediaEnableRange || !Number.isSafeInteger(totalSize) || totalSize <= 0) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  const [, a, b] = match;
  if (!a) {
    const size = Number(b);
    if (!Number.isSafeInteger(size) || size <= 0) return null;
    return {start: Math.max(0, totalSize - size), end: totalSize - 1, suffix: true};
  }
  const start = Number(a), end = b ? Number(b) : totalSize - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= totalSize) return null;
  return {start, end: Math.min(end, totalSize - 1), suffix: false};
}
