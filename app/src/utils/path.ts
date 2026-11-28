import { config } from '../config.js';

/** Decode the original URL path exactly once; never silently rewrite an S3 key. */
export function normalizePath(rawPath: string): string | null {
  if (!rawPath.startsWith('/uploads/') || /%2f|%5c/i.test(rawPath)) return null;
  let decoded: string;
  try { decoded = decodeURIComponent(rawPath); } catch { return null; }
  if (/[\\\x00-\x1f\x7f]/.test(decoded) || /%[0-9a-f]{2}/i.test(decoded)) return null;
  if (decoded.slice(1).split('/').some(p => !p || p === '.' || p === '..')) return null;
  return decoded;
}
export function isAllowedPath(normalizedPath: string): boolean {
  return config.mediaAllowedPrefixes.some(prefix => normalizedPath.startsWith(prefix + '/'));
}
export function pathToS3Key(normalizedPath: string): string {
  return config.s3Prefix ? `${config.s3Prefix}/${normalizedPath.slice(1)}` : normalizedPath.slice(1);
}
