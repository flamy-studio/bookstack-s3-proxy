# Architecture and HTTP contract

The Compose deployment retains the original two services: `bookstack-media` (Fastify, TypeScript and AWS SDK v3) and `bookstack-media-nginx` (HTTP edge cache). The app joins the private internal bridge and storage network; Nginx joins the internal bridge and the external reverse-proxy network. Neither publishes a host port. No object writes, deletes, lists, caller-specified buckets or caller-specified upstream endpoints are implemented.

An allowed request to `/uploads/images/2026/diagram.png` becomes `bookstack/uploads/images/2026/diagram.png` when `S3_PREFIX=bookstack`; with an empty prefix it becomes `uploads/images/2026/diagram.png`. The original path is decoded once, and ambiguous paths (encoded separators, residual percent-encoded octets, dot segments, empty segments, backslashes and control characters) are rejected. Query strings do not select objects or override headers. The policy requires a path *below* an allowed prefix.

| Endpoint | Methods | Purpose |
|---|---|---|
| `/health` | GET/HEAD | Process liveness |
| `/ready` | GET/HEAD | Storage reachability/readiness |
| `/uploads/*` | GET/HEAD | Allowed public objects |

At the edge, other methods return 405 and other paths 404. Malformed URLs may be rejected by HTTP parsing before route evaluation. A valid media path outside the allowlist returns 403. Missing objects return 404 when the S3 backend can distinguish them; denied storage access or unexpected upstream errors return 502; deadlines before headers return 504. After headers have been sent, a broken or timed-out stream terminates the connection rather than changing its status.

Plain GET is one GetObject. HEAD uses HeadObject. Conditional GET and Range obtain metadata first. If-None-Match takes precedence over If-Modified-Since; weak comparison and tag lists are accepted for If-None-Match. A matching validator yields 304; otherwise GET without an applicable range yields 200. Single satisfiable byte ranges yield 206; invalid/unsatisfiable ranges yield 416 with `Content-Range: bytes */size`. Multiple ranges are not supported. If-Range mismatch yields full 200. When the backend provides an ETag, a ranged GET sends If-Match and checks the returned ETag, length, status and Content-Range to detect changes or incompatible upstream responses. This is not a versioned snapshot guarantee for objects without ETags or for the conditional HEAD/GET pair.

Fastify sends the Node readable stream using its normal reply lifecycle and backpressure. HEAD and GET deadlines are separate; GET includes the body transfer at the application boundary, not the time spent delivering a buffered edge-cache response to a browser. Disconnects from the app cancel the upstream; an edge may continue fetching on behalf of cache behavior. Nginx buffers responses (memory and temporary/cache files); the 512 MiB cache size is a maintenance target, not a strict per-request disk bound.

## Edge cache

Only ordinary GET 200 responses are eligible for caching, honoring the origin's Cache-Control. HEAD, ranges, conditional requests, Authorization and Cookie requests bypass both lookup and storage. No stale serving on upstream failure; no negative or partial caching. The cache key is the original request URI, including query (query variations can fragment cache). One deployment maps to one bucket/prefix policy; clear the cache on policy/storage changes and when revoking public access. Browser caches may retain already published content until expiry. External CDN/proxy caches must follow the same access policy.

The edge rate limit is per immediate peer; behind a shared TLS reverse proxy it is an aggregate limit. Configure per-client limiting at the trusted ingress; do not trust arbitrary forwarded IP headers. Docker DNS resolves the app service after replacement. The included configuration is for Docker networking, not a host nginx installation.
