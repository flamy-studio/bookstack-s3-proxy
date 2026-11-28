# Deployment and migration

## Networks and ingress

Use Docker Engine + Compose v2. Reuse external networks `internet_proxy` and `s3_internal` if already present; otherwise create them (`docker network create NAME`, or `--internal` for a storage-only network if appropriate). Attach the HTTPS ingress and private storage respectively. The app network is created by Compose. Use a dedicated media hostname (e.g. `media.example.org`) on a separate origin; avoid broad parent-domain cookies. Do not publish the storage port or application port.

For Nginx Proxy Manager, set the proxy host to the media domain, HTTP target `bookstack-media-nginx`, port 80; terminate TLS with a valid certificate, force HTTPS, disable WebSockets and the optional second cache. Configure per-client rate limiting at the ingress if available. Do not expose health/readiness endpoints publicly if the ingress can restrict them. The edge config replaces the default nginx server rather than coexisting with it.

```bash
cp .env.example .env
chmod 600 .env
# Set the real endpoint, credentials, bucket and S3_PREFIX.
docker compose config --quiet
docker compose up -d --build --wait
docker compose logs --tail=100
docker compose exec bookstack-media-nginx wget -qO- http://127.0.0.1/ready
```

## Migrating the historical installation

The original service/container/network names and ENV names are retained to avoid requiring ingress changes. Back up the existing directory, `.env` and image identifiers; do not overwrite live secrets with `.env.example`. The default allowlist now contains only `/uploads/images`; explicitly review existing `MEDIA_ALLOWED_PREFIXES` before deploying, particularly the old `/uploads/files` and `/uploads/gallery` entries. Confirm the actual storage key layout. `S3_PREFIX=` means root; keep an existing nonempty prefix if it matches your objects. `PORT` is fixed to 8080 in Compose. The GET deadline is now a real wall-clock deadline, so adjust both app and ingress timeouts for large public objects or slow storage. Nginx is moved to the supported 1.30 image line; patch tags may move. Node stays on the 22 image line. CI tests Node 22 and 24. No image digest is pinned; record resolved image digests for production deployments.

Clear only the proxy cache after changing storage, allowlists or visibility; never delete storage volumes. For the default Compose project, stop the stack, identify its specific `nginx_cache` volume with `docker volume ls` / `docker volume inspect`, remove only that verified cache volume, then restart. Do not use a blanket volume deletion command on a live shared deployment. Previously cached content may also remain in external/browser caches.

Rollback: restore the previous reviewed config and image, recreate the services and re-run health and object tests. Do not restore a configuration known to expose private attachments. No storage migrations are performed by the proxy.

## Troubleshooting

- 403: verify allowlist and exact URL encoding. Do not widen the policy merely to make a private object visible.
- 404/502: distinguish missing objects from storage permission or endpoint failures. A private bucket may return 403 for a missing key, surfaced as 502.
- 504: inspect upstream latency and configured deadlines. Adjust timeout and ingress settings together.
- 429: rate limit uses the peer address; tune at trusted ingress for aggregate traffic.
- Cache: inspect `X-Cache-Status`; range and conditional requests intentionally bypass cache.
