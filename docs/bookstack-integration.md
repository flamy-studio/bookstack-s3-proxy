# BookStack integration

Read the official [file upload configuration](https://www.bookstackapp.com/docs/admin/upload-config/) and [attachment permission documentation](https://www.bookstackapp.com/docs/user/attachments/) for your installed BookStack version. The proxy is independent of BookStack and has no session or page permission integration.

A typical BookStack environment (use your own private endpoint, bucket and separate writer credentials):

```dotenv
STORAGE_TYPE=s3
STORAGE_S3_KEY=replace-with-bookstack-writer-key
STORAGE_S3_SECRET=replace-with-bookstack-writer-secret
STORAGE_S3_BUCKET=bookstack-media
STORAGE_S3_REGION=us-east-1
STORAGE_S3_ENDPOINT=http://s3:8333
STORAGE_URL=https://media.example.org
```

The corresponding proxy uses its own read-only credentials and `S3_PREFIX=` when actual keys start with `uploads/images/`. The original deployment used an extra `bookstack/` prefix; if your storage has one, set `S3_PREFIX=bookstack` and ensure generated URLs still match the proxy's `/uploads/...` contract. BookStack's `STORAGE_URL` is the base for generated image URLs; it does not automatically change existing stored content references or turn private attachments into authorized media. Verify actual keys and generated URLs by uploading a non-sensitive image. Follow BookStack's supported migration tools for existing URLs rather than blindly editing the database.

Do not expose attachment keys through this public media origin. Keep attachment delivery through BookStack's permission checks, using its version-appropriate attachment storage setting. The default proxy allowlist deliberately excludes `/uploads/files`. `/uploads/gallery` or other prefixes should only be enabled after confirming they contain no restricted content. The original deployment used SeaweedFS; use a backend-specific S3 policy and verify real compatibility before deployment.
