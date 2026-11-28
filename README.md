# BookStack S3 Proxy

**Keep your object storage private. Serve public BookStack media through a dedicated gateway.**

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![Node.js 22 / 24](https://img.shields.io/badge/Node.js-22%20%2F%2024-339933)](app/package.json)
[![CI](https://github.com/flamy-studio/bookstack-s3-proxy/actions/workflows/ci.yml/badge.svg)](https://github.com/flamy-studio/bookstack-s3-proxy/actions/workflows/ci.yml)

[Русская версия](README.ru.md) · [Documentation](docs/README.md) · [Security](SECURITY.md)

A small, read-only media gateway built for self-hosted BookStack deployments using S3-compatible storage. It streams objects from a fixed bucket and prefix, while the storage endpoint and credentials remain on the private network. Nginx handles public media caching and edge request limits.

Built by [Flamy Studio](https://flamy.studio). This is an independent integration, not an official BookStack component.

## What it does

- Serves public media via `GET` and `HEAD`, with explicit path allowlists.
- Streams full objects and single byte ranges without loading entire files into Node.js memory.
- Supports ETag, Last-Modified, conditional requests and If-Range.
- Keeps the storage endpoint, bucket and credentials under operator control.
- Provides separate liveness and readiness endpoints and an optional disk-backed Nginx cache (included in Compose).

**Security boundary:** this service does not enforce BookStack user or page permissions. Only objects deliberately intended for public access may be exposed. Private attachments must remain behind BookStack's own authorization. See [security model](docs/security.md).

## Architecture

```text
Browser → TLS reverse proxy → Nginx edge → Fastify media service → private S3 endpoint
                                 │              GET / HEAD only
                                 └ disk cache
```

The original deployment used SeaweedFS. Other S3-compatible backends are candidates for integration, not a guarantee of full compatibility.

## Quick start

Requirements: Docker Engine and Compose v2, an S3-compatible backend, and an existing HTTPS reverse proxy. Connect the proxy to `internet_proxy` and the storage service to `s3_internal` (create those networks if they do not exist).

```bash
cp .env.example .env
chmod 600 .env
# Set the S3 endpoint, bucket, read-only credentials and actual key prefix.
docker compose up -d --build
```

Direct the external reverse proxy to `bookstack-media-nginx:80` on the shared network. No host port is published by default. Check the internal edge:

```bash
docker compose exec bookstack-media-nginx wget -qO- http://127.0.0.1/health
docker compose exec bookstack-media-nginx wget -qO- http://127.0.0.1/ready
```

Configure BookStack's S3 image storage and `STORAGE_URL` according to [the integration guide](docs/bookstack-integration.md). Do not expose `/uploads/files` unless you have independently verified that all matching objects are intended for that audience.

## Documentation

| Document | Contents |
|---|---|
| [Architecture](docs/architecture.md) | Data flow, HTTP and cache contract |
| [Deployment](docs/deployment.md) | Docker, Nginx Proxy Manager, migration and rollback |
| [Configuration](docs/configuration.md) | Environment settings |
| [BookStack integration](docs/bookstack-integration.md) | Image URLs and storage permissions |
| [Security](docs/security.md) | Threat model and operational boundaries |
| [Testing](docs/testing.md) | Automated and deployment acceptance |
| [Maintenance audit](docs/audit.md) | Findings and verification status |

## Development

```bash
cd app
npm ci --ignore-scripts
npm test
npm audit --omit=dev --audit-level=moderate
npm audit --audit-level=high
```

## Release status

[v1.1.0](https://github.com/flamy-studio/bookstack-s3-proxy/releases/tag/v1.1.0) is the first public stable release. Local acceptance passed (41/41 tests; no known npm vulnerabilities reported in either audit), and the [final CI run](https://github.com/flamy-studio/bookstack-s3-proxy/actions/runs/46193063414) passed on Node.js 22 and 24, Nginx and Docker Compose.

Full end-to-end validation of this version against a live BookStack and SeaweedFS deployment has not been performed. Follow the [deployment acceptance checklist](docs/testing.md#deployment-acceptance-on-a-non-sensitive-test-instance) before production rollout. See [CHANGELOG](CHANGELOG.md) and the [maintenance audit](docs/audit.md) for evidence and scope.

## License

Apache License 2.0. The original MIT copyright and license notice are retained in [docs/LICENSE-MIT-original.txt](docs/LICENSE-MIT-original.txt). See [LICENSE](LICENSE) and [NOTICE](NOTICE).
