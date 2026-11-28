import type { Config } from './types/env.js';

function requireEnv(name: string): string {
  const val = process.env[name];
  if (!val || !val.trim()) throw new Error(`Missing required env variable: ${name}`);
  return val;
}
function boolEnv(name: string, fallback: boolean): boolean {
  const val = process.env[name]?.toLowerCase();
  if (val === undefined) return fallback;
  if (val === 'true' || val === '1') return true;
  if (val === 'false' || val === '0') return false;
  throw new Error(`Invalid boolean: ${name}`);
}
function intEnv(name: string, fallback: number, min: number, max: number): number {
  const val = process.env[name];
  if (val === undefined) return fallback;
  const n = Number(val);
  if (!/^\d+$/.test(val) || !Number.isSafeInteger(n) || n < min || n > max) {
    throw new Error(`Invalid integer: ${name} (expected ${min}..${max})`);
  }
  return n;
}
function endpoint(): string {
  const raw = requireEnv('S3_ENDPOINT');
  try {
    const u = new URL(raw);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.search || u.hash) throw new Error();
    return raw;
  } catch { throw new Error('Invalid S3_ENDPOINT: expected HTTP(S) URL without credentials, query or fragment'); }
}
function loadConfig(): Config {
  const prefixes = (process.env.MEDIA_ALLOWED_PREFIXES ?? '/uploads/images').split(',').map(p => p.trim());
  if (prefixes.some(p => !/^\/uploads\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(p))) {
    throw new Error('Invalid MEDIA_ALLOWED_PREFIXES: explicit subdirectories of /uploads required');
  }
  const s3Prefix = (process.env.S3_PREFIX ?? 'bookstack').replace(/\/$/, '');
  if (s3Prefix && (s3Prefix.split('/').some(p => !p || p === '.' || p === '..') || /[\\\x00-\x1f\x7f]/.test(s3Prefix))) {
    throw new Error('Invalid S3_PREFIX');
  }
  const cache = process.env.MEDIA_CACHE_CONTROL ?? 'public, max-age=300';
  if (!cache.trim() || /[^\x20-\x7e]/.test(cache)) throw new Error('Invalid MEDIA_CACHE_CONTROL');
  return {
    nodeEnv: process.env.NODE_ENV ?? 'production',
    port: intEnv('PORT', 8080, 1, 65535),
    logLevel: process.env.LOG_LEVEL ?? 'info',
    trustProxyHops: intEnv('TRUST_PROXY_HOPS', 0, 0, 10),
    mediaPublicBaseUrl: process.env.MEDIA_PUBLIC_BASE_URL ?? '',
    mediaAllowedPrefixes: prefixes,
    mediaCacheControl: cache,
    mediaEnableEtag: boolEnv('MEDIA_ENABLE_ETAG', true),
    mediaEnableRange: boolEnv('MEDIA_ENABLE_RANGE', true),
    s3Endpoint: endpoint(),
    s3Region: process.env.S3_REGION ?? 'us-east-1',
    s3AccessKey: requireEnv('S3_ACCESS_KEY'),
    s3SecretKey: requireEnv('S3_SECRET_KEY'),
    s3Bucket: requireEnv('S3_BUCKET'),
    s3Prefix,
    s3ForcePathStyle: boolEnv('S3_FORCE_PATH_STYLE', true),
    requestTimeoutMs: intEnv('REQUEST_TIMEOUT_MS', 30000, 1, 2147483647),
    headTimeoutMs: intEnv('HEAD_TIMEOUT_MS', 10000, 1, 2147483647),
    streamTimeoutMs: intEnv('STREAM_TIMEOUT_MS', 60000, 1, 2147483647),
    s3HealthKey: process.env.S3_HEALTH_KEY || undefined,
  };
}
export const config = loadConfig();
