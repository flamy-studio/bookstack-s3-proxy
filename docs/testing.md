# Testing and acceptance

## Release acceptance — v1.1.0

The release was published on 2026-11-28 from commit `55ee987505ef3c4d7ba57cc27148c46eda8013b4`. The [initial CI run](https://github.com/flamy-studio/bookstack-s3-proxy/actions/runs/46192675541) and [final CI run](https://github.com/flamy-studio/bookstack-s3-proxy/actions/runs/46193063414) both passed all four jobs: Node.js 22, Node.js 24, Nginx edge and Docker Compose. Local acceptance recorded 41/41 tests and zero known vulnerabilities in full and production npm audits. See the [maintenance audit](audit.md#final-ci-and-release-acceptance--2026-11-28) for evidence and limits.

The Docker job verifies build, startup, Nginx configuration and edge liveness, not actual S3 readiness. Live BookStack/SeaweedFS E2E, container vulnerability scanning and sustained-load tests were not performed as part of this release acceptance.

## Reproducing the checks for future releases

The dependency lockfile was refreshed through npm during local acceptance (see [audit](audit.md)). Reproduce the checked build using the committed lockfile:

```bash
cd app
npm ci --ignore-scripts
npm test
npm audit --omit=dev --audit-level=moderate
npm audit --audit-level=high
```

Address the actual audit output with targeted upgrades, not `npm audit fix --force`. Review `package.json` and `package-lock.json` together. Run the current Node and Docker builds via CI. The full test suite has pure helper tests and HTTP tests exercising a real Fastify process + real AWS SDK against a local mock HTTP S3 endpoint. The mock verifies request method, key, signature presence, response status and body; it does not independently validate SigV4 cryptography or real S3 permissions. The standalone Python test runs the nginx edge against a local HTTP double (`python3 tests/nginx-smoke.py`, nginx required). CI also builds the real Compose services and checks edge liveness; it does not claim real storage readiness.

## Deployment acceptance on a non-sensitive test instance

1. Confirm `docker compose up -d --build --wait` succeeds; liveness and readiness succeed. Use a real known probe key, not a fake 404.
2. Upload a non-sensitive BookStack image and verify the real media URL, MIME, bytes and thumbnails. Confirm the backend sees read-only signed requests.
3. Check HEAD, matching and nonmatching If-None-Match, If-Modified-Since, single byte range, invalid range and If-Range. Compare bytes with the source.
4. Test missing, denied and out-of-prefix objects; verify write rejection and that private attachments remain inaccessible through the media origin.
5. Confirm ordinary GET MISS/HIT, conditional/range bypass and cache purge on policy changes. Check multiple concurrent large transfers, disk usage, disconnect and slow backend behavior.
6. Recreate the app container, verify edge DNS refresh and health; test graceful shutdown and log redaction/rotation. Verify TLS and per-client ingress behavior.
7. Scan resolved container images, record versions/digests and npm audit results. Record acceptance with actual evidence. Do not label the mock test as a SeaweedFS or BookStack E2E.
