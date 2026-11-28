# Security model

The service is an anonymous read gateway for explicitly public objects, **not an access-control proxy for private BookStack content**. Knowing an allowed object URL is sufficient to retrieve it. Random filenames, a private S3 network, a read-only credential, an opaque key and a separate origin do not enforce BookStack permissions. Do not route restricted images or attachments through it. If access is not intended to be public, use BookStack's authorized storage/attachment mechanism instead.

- Grant the proxy its own GetObject permission on only the public prefixes. Do not grant PutObject, DeleteObject, unrestricted bucket access or broad ListBucket solely for readiness. The BookStack writer has a separate identity. Keep endpoint private, use HTTPS to it where appropriate, and do not disable TLS verification.
- Only the operator sets endpoint/bucket/prefix; untrusted URL queries cannot set them. The path is decoded once and ambiguous forms rejected. No application authorization is implemented.
- Use a separate media origin, no parent-domain cookies; object content is untrusted. The app sets `nosniff`, restrictive sandbox CSP and `no-referrer`. These are defense in depth, not malware scanning or file-type validation. Direct HTML/SVG navigation is constrained; validate legitimate embedded content after rollout.
- Public cache must not be used for private data. Purge edge/external caches after visibility changes and consider browser TTL. No stale serving is configured. Rate limits are peer-based; apply trusted per-client and connection limits at ingress. Cache and storage bandwidth need capacity limits.
- App runs non-root and read-only in Compose with no capabilities. Nginx retains its normal container privilege model for binding port 80 and cache writes. No host ports are published. Restrict access to shared Docker networks.
- App custom access logs omit URL, key and bucket; raw credentials are not deliberately logged. Framework/SDK diagnostics, nginx error logs and external ingress logs can still contain request metadata: protect, review and rotate logs. Do not place secrets in object names or query strings.
- Node and Nginx patch tags move. Run npm audit, update lockfile via npm, scan container images and record deployed digests. An advisory count is not proof of exploitability or absence of vulnerabilities.

See [SECURITY.md](../SECURITY.md) for reporting.
