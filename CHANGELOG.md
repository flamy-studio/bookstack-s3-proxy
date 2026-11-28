# Changelog

## 1.1.0 — release candidate (2026-11-28)

- Public repository renamed to BookStack S3 Proxy; documentation rewritten in English and Russian, internal deployment identifiers replaced with examples. Apache-2.0 distribution with original MIT notice retained.
- Corrected conditional GET and single range behavior, If-Range and response lifecycle; preserve exact object key mapping and validate upstream range metadata.
- Strict configuration validation, bounded storage operations, disconnect cancellation and optional existing readiness object.
- Public images only by default; private attachment exposure is explicitly outside the security model. Add sandbox CSP and suppress path/bucket in custom app logs.
- Edge cache limited to ordinary GET 200, no stale serving, dynamic Docker DNS, default server replacement, explicit peer rate-limit semantics. Update Nginx image line to 1.30; retain service names and Node 22 container line.
- Add unit and HTTP integration tests, local nginx policy tests, CI and Dependabot.
- Update Fastify to 5.12.8 and AWS SDK client-s3 to 3.1179.0; refresh the lockfile through npm without forced major upgrades. Adapt Fastify types and handle ambiguous If-Range headers. Local clean install, TypeScript build and 41/41 tests passed on Node.js 24.22.2; full and production npm audits reported zero known vulnerabilities.
- **Pending:** full CI (Node.js 22/24, Nginx and Docker) and actual BookStack/S3 deployment verification. Do not tag stable before acceptance.

## 1.0.0 — historical baseline

Original read-only BookStack/SeaweedFS media proxy. Historical installation was reported working by the project owner; no original automated acceptance report was included in the source archive. New public history starts from the reviewed candidate; prior private history is not imported.
