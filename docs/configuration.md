# Configuration

Copy `.env.example` to `.env`, protect it (0600) and never commit it. Required variables must be nonempty. Integer/boolean settings are validated at startup; an invalid setting prevents launch. Compose pins the internal port to 8080; standalone Node uses the configured port.

| Variable | Default / purpose |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | 8080; 1–65535 (Compose fixed to 8080) |
| `LOG_LEVEL` | `info`; Pino log level |
| `TRUST_PROXY_HOPS` | 0; do not use untrusted forwarded identity for authorization |
| `MEDIA_PUBLIC_BASE_URL` | Empty; retained for configuration compatibility, informational only |
| `S3_ENDPOINT` | Required HTTP(S) URL, no embedded credentials/query/fragment |
| `S3_REGION` | `us-east-1` |
| `S3_ACCESS_KEY`, `S3_SECRET_KEY` | Required; dedicated read-only identity |
| `S3_BUCKET` | Required |
| `S3_PREFIX` | `bookstack` in code for historical compatibility; example explicitly sets empty for root-level storage |
| `S3_FORCE_PATH_STYLE` | true; typical for SeaweedFS and other compatible endpoints |
| `MEDIA_ALLOWED_PREFIXES` | `/uploads/images`; comma-separated explicit subdirectories of `/uploads` |
| `MEDIA_CACHE_CONTROL` | `public, max-age=300`; set `no-store` when appropriate and purge old cache |
| `MEDIA_ENABLE_ETAG` | true; expose ETag and compare explicit tags; wildcard remains an existence condition |
| `MEDIA_ENABLE_RANGE` | true; false ignores Range |
| `REQUEST_TIMEOUT_MS` | 30000; SDK request-handler timeout |
| `HEAD_TIMEOUT_MS` | 10000; wall-clock HeadObject deadline |
| `STREAM_TIMEOUT_MS` | 60000; GetObject + body deadline at application |
| `S3_HEALTH_KEY` | Optional exact full key of an existing readable object; recommended |

Without `S3_HEALTH_KEY`, readiness uses the legacy deliberately missing `.health-probe` key under the S3 prefix. A 404 is accepted as reachability, not proof that real objects are readable (some backends cannot distinguish a missing bucket from a missing object in HEAD). Least-privilege storage may return 403 for missing keys without list permission: configure an existing probe object rather than granting broad listing. With an explicit probe, a missing object is a readiness failure.
