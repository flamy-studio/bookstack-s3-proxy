import Fastify from 'fastify';
import { config } from './config.js';
import { logger, fastifyLoggerOptions } from './utils/logger.js';
import { healthRoutes } from './routes/health.js';
import { mediaRoutes } from './routes/media.js';

const app = Fastify({
  logger: fastifyLoggerOptions,
  requestIdHeader: false,
  requestIdLogLabel: 'req_id',
  disableRequestLogging: true, // Ведем собственный структурированный access-лог
  trustProxy: config.trustProxyHops === 0
    ? false
    : (_address: string, hop: number) => hop < config.trustProxyHops,
});

// Регистрируем маршруты
app.register(healthRoutes);
app.register(mediaRoutes);
app.addHook('onResponse', async (req, reply) => {
  logger.info({req_id: req.id, method: req.method, status: reply.statusCode, duration_ms: reply.elapsedTime}, 'Request completed');
});

// Глобальный обработчик для несуществующих путей
app.setNotFoundHandler((_req, reply) => {
  reply.status(404).send({ error: 'Not Found' });
});

app.setErrorHandler((err, _req, reply) => {
  const code = typeof err === 'object' && err !== null && 'statusCode' in err ? err.statusCode : undefined;
  const status = typeof code === 'number' && Number.isInteger(code) && code >= 400 && code < 600 ? code : 500;
  logger.warn({ status, error_type: err instanceof Error ? err.name : 'UnknownError' }, 'Request rejected');
  for (const name of ['Content-Type', 'Content-Length', 'Content-Encoding', 'Content-Disposition', 'Content-Range', 'ETag', 'Last-Modified', 'Accept-Ranges']) reply.removeHeader(name);
  reply.header('Cache-Control', 'no-store').status(status).send({ error: status === 504 ? 'Gateway Timeout' : status >= 500 ? 'Internal Server Error' : 'Bad Request' });
});

const start = async (): Promise<void> => {
  try {
    await app.listen({ port: config.port, host: '0.0.0.0' });
    logger.info({
      msg: 'bookstack-s3-proxy started',
      port: config.port,
      allowed_prefix_count: config.mediaAllowedPrefixes.length,
    });
  } catch (err) {
    logger.error({ error_type: err instanceof Error ? err.name : 'UnknownError' }, 'Failed to start server');
    process.exit(1);
  }
};

process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, shutting down');
  await app.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('Received SIGINT, shutting down');
  await app.close();
  process.exit(0);
});

start();
