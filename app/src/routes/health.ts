import type { FastifyInstance } from 'fastify';
import { headObject } from '../services/s3.js';
import { config } from '../config.js';

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  // Liveness-проба: сервис запущен
  app.get('/health', async (_req, reply) => {
    reply.send({ status: 'ok', ts: new Date().toISOString() });
  });

  // Readiness-проба: сервис может достучаться до S3
  app.get('/ready', async (_req, reply) => {
    // Делаем HeadObject по заведомо отсутствующему ключу для проверки связности
    // Нам важно только то, что S3 отвечает (даже 404 означает доступность)
    const probeKey = config.s3HealthKey ?? [config.s3Prefix, '.health-probe'].filter(Boolean).join('/');
    try {
      await headObject(probeKey);
      reply.send({ status: 'ready', s3: 'ok', ts: new Date().toISOString() });
    } catch (err: unknown) {
      if (!config.s3HealthKey && err instanceof Error && err.name === 'S3NotFoundError') {
        // 404 допустим — S3 доступен
        reply.send({ status: 'ready', s3: 'ok', ts: new Date().toISOString() });
        return;
      }
      reply
        .status(503)
        .send({ status: 'not_ready', s3: 'unreachable', ts: new Date().toISOString() });
    }
  });
}
