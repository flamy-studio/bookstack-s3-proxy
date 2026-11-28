# Maintenance audit — 2026-11-28

## Scope and status

Review of the provided historical 1.0.0 source archive and the changes released in 1.1.0. Source archive contained a small TypeScript Fastify service, AWS SDK, Nginx edge and Compose. No prior automated acceptance report was included. Historical operation is owner-reported. No old Git history was imported into the public repository.

**Final verdict: RELEASE ACCEPTED (automated scope) / LIVE DEPLOYMENT ACCEPTANCE NOT RUN.** [v1.1.0](https://github.com/flamy-studio/bookstack-s3-proxy/releases/tag/v1.1.0) was published on 2026-11-28 after local acceptance and two successful CI runs. Historical review findings and environment limitations are preserved below. See the final acceptance section for the release evidence.

| Finding | Implemented change | Evidence / remaining work |
|---|---|---|
| Unmatched conditional GET fell through range parsing even with no Range, resulting in 416 | Separate conditional and range paths | Helper and Fastify/mock S3 HTTP tests pass |
| `pipeline(readable, reply.raw)` bypassed Fastify reply lifecycle | Return `reply.send(stream)` | Fastify/mock S3 HTTP tests pass |
| Missing If-Range handling, wrong conditional priority and exact-only ETag comparison | Explicit validators and range metadata checks | Unit and mock S3 HTTP tests pass; live S3 integration not run |
| Second decode of Fastify params and path normalization altered keys | Raw path decoded once; reject ambiguous segments | Unit tests pass |
| Loose ENV parsing and per-call requestTimeout options not reliable deadlines | Strict validation, AbortSignal and body deadline | Unit and mock upstream error tests pass; live cancellation testing not run |
| Unauthenticated public files under broad default prefixes | Default images only; explicit risk and migration notes | Policy test passes; BookStack permission integration intentionally not implemented |
| Cache held negative/partial responses, stale on errors; default server coexistence | Cache only ordinary GET 200, no stale, replace default server, Docker DNS | Local Nginx policy tests and Docker Compose smoke CI pass; live deployment not run |
| Peer rate limit behind shared ingress | Document aggregate limit; do not blindly trust X-Forwarded-For | Production topology verification pending |
| Full paths/bucket in custom logs | Reduced custom access metadata and no routine upstream error text | Mock S3 HTTP log check passed; production log review remains necessary; framework/error logs can contain metadata |
| Private deployment identifiers in README, ENV and nginx | Neutral reserved-domain examples and generic service names | Known-marker scan; old history not imported |
| Original MIT license | Apache-2.0 distribution requested by owner; retain original MIT notice | Rights/third-party obligations remain owner's responsibility |
| Fastify 5.8.2 and old transitive graph | Update Fastify and AWS SDK through npm; refresh lockfile | Local full and production audits reported zero known vulnerabilities |

## Historical dependency baseline (before local refresh)

- Fastify 5.8.2; AWS SDK client-s3 3.1004.0; Pino 9.14.0; TypeScript 5.9.3; @types/node 22.19.15. Node 22 base image; Nginx updated from 1.27 to 1.30 image line.
- Fastify [GHSA-444r-cwp2-x5xf](https://github.com/fastify/fastify/security/advisories/GHSA-444r-cwp2-x5xf) affects <=5.8.2; the vulnerable application-specific host/protocol authorization use is not present here. Subsequent advisories include [GHSA-3m5p-2c4r-xxw2](https://github.com/fastify/fastify/security/advisories/GHSA-3m5p-2c4r-xxw2) (patched 5.12.1) and [GHSA-3qgw-9275-xf8w](https://github.com/fastify/fastify/security/advisories/GHSA-3qgw-9275-xf8w) (patched 5.12.8). The initial review recommended updating to at least 5.12.8 within major 5 and auditing the actual graph; this is not a claim that the later advisories apply to the original code or that 5.12.8 is the latest or sufficient for all advisories.
- During the initial review, the original lockfile's resolution entries and integrity hashes were retained; only root metadata was updated. `npm ci --offline` failed ENOTCACHED and the registry DNS lookup failed. No new integrity values or audit results were claimed at that stage; the actual npm refresh followed during local acceptance.

## Performed verification in the initial review environment

- TypeScript syntax transpilation of all 9 source files using locally available TypeScript 5.8.3 (not full typecheck against locked modules).
- 33/33 pure Node test cases passed (path, prefix, range, validator, configuration). Run using transpiled output; no actual Fastify or AWS SDK modules installed locally.
- Actual local nginx 1.26.3 syntax check plus 12 HTTP scenarios passed against a local HTTP double. Docker-specific resolver, address, listen port and cache paths adapted in the test harness. Not a test of the target 1.30 container image or real S3.
- At this initial stage, full npm build and HTTP integration, dependency audit, Docker image build/scan, live BookStack and SeaweedFS, sustained load and release acceptance had not been run. The following sections supersede the initial status for completed checks.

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

**Local verdict:** LOCAL ACCEPTANCE PASSED. This was an intermediate milestone before CI, not the final release status.

## Final CI and release acceptance — 2026-11-28

Evidence: project owner supplied GitHub CLI output for the two successful CI runs and the published release/tag. The reviewed repository archive identifies the final commit as `55ee987505ef3c4d7ba57cc27148c46eda8013b4`. The committed workflow was inspected for the scope of the jobs; the remote jobs were not independently rerun during this documentation update.

| Check | Initial CI | Final CI |
|---|---|---|
| Run | [46192675541](https://github.com/flamy-studio/bookstack-s3-proxy/actions/runs/46192675541) | [46193063414](https://github.com/flamy-studio/bookstack-s3-proxy/actions/runs/46193063414) |
| Source | `6eb0a240a7d2a2b96056194e31b5693cbf4ae4d9` | `55ee987505ef3c4d7ba57cc27148c46eda8013b4` |
| Node.js 22 | PASS (17 s) | PASS (13 s) |
| Node.js 24 | PASS (16 s) | PASS (14 s) |
| Nginx edge | PASS (18 s) | PASS (17 s) |
| Docker / Compose | PASS (63 s) | PASS (56 s) |

The Node jobs run the committed lockfile install, TypeScript build, automated tests and npm audit gates (production Moderate, full graph High). The edge job runs the Python HTTP smoke suite against Nginx. The Docker job builds and starts the services, validates Compose configuration and Nginx syntax, and checks edge liveness. It does not verify real S3 readiness. The final CI uses checkout/setup-node v5; the previously reported Node.js 20 action-runtime warnings were absent from the final supplied run summary.

The release [v1.1.0](https://github.com/flamy-studio/bookstack-s3-proxy/releases/tag/v1.1.0) was published as Latest; the tag resolves to `55ee987505ef3c4d7ba57cc27148c46eda8013b4`. No forced major dependency upgrade or audit threshold reduction was used to pass CI.

### Residual validation scope

| Check | Status |
|---|---|
| Live BookStack and SeaweedFS end-to-end, real storage permissions and readiness | NOT RUN |
| Production ingress/TLS, cache purge and topology validation | NOT RUN |
| Sustained load, large transfers, live cancellation and container recreation under load | NOT RUN |
| Container image vulnerability scan and deployed image digest recording | NOT RUN |

These are deployment acceptance tasks, not failed release CI checks. The proxy does not enforce BookStack user permissions. See [deployment acceptance](testing.md#deployment-acceptance-on-a-non-sensitive-test-instance) and [security](security.md).

**Final verdict: RELEASE ACCEPTED (automated scope) / LIVE DEPLOYMENT ACCEPTANCE NOT RUN.**
