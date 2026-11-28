# Maintenance audit — 2026-11-28

## Scope and status

Review of the provided historical 1.0.0 source archive and revised 1.1.0 candidate. Source archive contained a small TypeScript Fastify service, AWS SDK, Nginx edge and Compose. No prior automated acceptance report was included. Historical operation is owner-reported. No old Git history is carried into the candidate.

**Initial verdict (before local dependency refresh): SOURCE REVIEWED / RELEASE BLOCKED pending dependency refresh, full build/audit and real deployment checks.** See the dated follow-up below for the current status.

| Finding | Candidate change | Evidence / remaining work |
|---|---|---|
| Unmatched conditional GET fell through range parsing even with no Range, resulting in 416 | Separate conditional and range paths | Helper tests pass; actual app integration pending |
| `pipeline(readable, reply.raw)` bypassed Fastify reply lifecycle | Return `reply.send(stream)` | Full Fastify HTTP tests pending |
| Missing If-Range handling, wrong conditional priority and exact-only ETag comparison | Explicit validators and range metadata checks | Unit tests pass; upstream integration pending |
| Second decode of Fastify params and path normalization altered keys | Raw path decoded once; reject ambiguous segments | Unit tests pass |
| Loose ENV parsing and per-call requestTimeout options not reliable deadlines | Strict validation, AbortSignal and body deadline | Unit tests pass; live cancellation testing pending |
| Unauthenticated public files under broad default prefixes | Default images only; explicit risk and migration notes | Policy test passes; BookStack permission integration intentionally not implemented |
| Cache held negative/partial responses, stale on errors; default server coexistence | Cache only ordinary GET 200, no stale, replace default server, Docker DNS | Local nginx policy test passes; Docker deployment pending |
| Peer rate limit behind shared ingress | Document aggregate limit; do not blindly trust X-Forwarded-For | Production topology verification pending |
| Full paths/bucket in custom logs | Reduced custom access metadata and no routine upstream error text | Real runtime log check pending; framework/error logs can contain metadata |
| Private deployment identifiers in README, ENV and nginx | Neutral reserved-domain examples and generic service names | Known-marker scan; old history not imported |
| Original MIT license | Apache-2.0 distribution requested by owner; retain original MIT notice | Rights/third-party obligations remain owner's responsibility |
| Fastify 5.8.2 and old transitive graph | Keep coherent original lock for review; update with actual resolver before release | BLOCKED: npm registry unreachable in review environment |

## Dependency baseline (original lockfile)

- Fastify 5.8.2; AWS SDK client-s3 3.1004.0; Pino 9.14.0; TypeScript 5.9.3; @types/node 22.19.15. Node 22 base image; Nginx updated from 1.27 to 1.30 image line.
- Fastify [GHSA-444r-cwp2-x5xf](https://github.com/fastify/fastify/security/advisories/GHSA-444r-cwp2-x5xf) affects <=5.8.2; the vulnerable application-specific host/protocol authorization use is not present here. Subsequent advisories include [GHSA-3m5p-2c4r-xxw2](https://github.com/fastify/fastify/security/advisories/GHSA-3m5p-2c4r-xxw2) (patched 5.12.1) and [GHSA-3qgw-9275-xf8w](https://github.com/fastify/fastify/security/advisories/GHSA-3qgw-9275-xf8w) (patched 5.12.8). Update to at least 5.12.8 within major 5, then audit actual graph; this is not a claim that the later advisories apply to the original code or that 5.12.8 is the latest or sufficient for all advisories.
- The lockfile's resolution entries and integrity hashes are unchanged; only root metadata updated. `npm ci --offline` failed ENOTCACHED and the registry DNS lookup failed. No fabricated new integrity values and no claimed zero-vulnerability result.

## Performed verification in the initial review environment

- TypeScript syntax transpilation of all 9 source files using locally available TypeScript 5.8.3 (not full typecheck against locked modules).
- 33/33 pure Node test cases passed (path, prefix, range, validator, configuration). Run using transpiled output; no actual Fastify or AWS SDK modules installed locally.
- Actual local nginx 1.26.3 syntax check plus 12 HTTP scenarios passed against a local HTTP double. Docker-specific resolver, address, listen port and cache paths adapted in the test harness. Not a test of the target 1.30 container image or real S3.
- Full npm build and HTTP integration, dependency audit, Docker image build/scan, real BookStack and SeaweedFS, sustained load and release acceptance: **NOT RUN**. CI is prepared, not yet executed.

## Local acceptance follow-up — 2026-11-28

Evidence: project owner supplied PowerShell output from the working tree after applying the Fastify compatibility patch and updating dependencies through npm. The results below refer to that local run, not an independently reproduced execution in the initial review environment.

| Check | Result |
|---|---|
| Node.js / npm | 24.22.2 / 11.19.1 |
| Fastify / AWS SDK client-s3 | 5.12.8 / 3.1179.0 |
| AWS XML builder | 3.972.43 |
| fast-uri | 3.1.9 and 4.2.4 |
| npm ci --ignore-scripts | PASS; 95 packages installed |
| npm audit | PASS; 0 known vulnerabilities reported |
| npm audit --omit=dev | PASS; 0 known vulnerabilities reported |
| TypeScript build and automated tests | PASS; 41/41, 0 failed, 0 skipped |

The earlier TypeScript incompatibilities were addressed using a bounded trust-proxy function, explicit narrowing of unknown errors and safe handling of ambiguous If-Range headers. The HTTP integration tests exercised Fastify and the AWS SDK against a local S3 HTTP double; signature presence was checked, not independent cryptographic verification or real S3 authorization. No forced major upgrades or audit exclusions were used. Audit results are point-in-time observations.

**Current verdict: LOCAL ACCEPTANCE PASSED / CI AND DEPLOYMENT ACCEPTANCE PENDING.** Node.js 22, target Docker images, real BookStack/S3 integration and full deployment acceptance remain outstanding. See [testing](testing.md) and [security](security.md). No stable release is authorized solely by these checks.
