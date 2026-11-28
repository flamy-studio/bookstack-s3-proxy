# Changelog

## 1.1.0 — stable (2026-11-28)

- Public repository renamed to BookStack S3 Proxy; documentation rewritten in English and Russian, internal deployment identifiers replaced with examples. Apache-2.0 distribution with original MIT notice retained.
- Corrected conditional GET and single range behavior, If-Range and response lifecycle; preserve exact object key mapping and validate upstream range metadata.
- Strict configuration validation, bounded storage operations, disconnect cancellation and optional existing readiness object.
- Public images only by default; private attachment exposure is explicitly outside the security model. Add sandbox CSP and suppress path/bucket in custom app logs.
- Edge cache limited to ordinary GET 200, no stale serving, dynamic Docker DNS, default server replacement, explicit peer rate-limit semantics. Update Nginx image line to 1.30; retain service names and Node 22 container line.
- Add unit and HTTP integration tests, local nginx policy tests, CI and Dependabot.
- Update Fastify to 5.12.8 and AWS SDK client-s3 to 3.1179.0; refresh the lockfile through npm without forced major upgrades. Adapt Fastify types and handle ambiguous If-Range headers. Local clean install, TypeScript build and 41/41 tests passed on Node.js 24.22.2; full and production npm audits reported zero known vulnerabilities.
- Finalize GitHub Actions on checkout/setup-node v5 and configure Dependabot for scheduled minor and patch updates without automatic merging.
- Both CI runs passed all four jobs (Node.js 22/24, Nginx and Docker Compose); [final run](https://github.com/flamy-studio/bookstack-s3-proxy/actions/runs/46193063414). Published as [v1.1.0](https://github.com/flamy-studio/bookstack-s3-proxy/releases/tag/v1.1.0).
- Full live BookStack/SeaweedFS deployment acceptance, container vulnerability scanning and sustained-load testing were not performed; these are separate deployment checks, not results of the release CI.

## 1.0.0 — historical baseline

Original read-only BookStack/SeaweedFS media proxy. Historical installation was reported working by the project owner; no original automated acceptance report was included in the source archive. The new public history starts from the reviewed source baseline; prior Git history was not imported.
