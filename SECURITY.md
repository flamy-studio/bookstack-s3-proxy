# Security policy

Only the latest maintained release line is intended for security fixes. The first public stable release is [v1.1.0](https://github.com/flamy-studio/bookstack-s3-proxy/releases/tag/v1.1.0). The automated release checks have passed; live deployment acceptance remains environment-specific. See [testing and acceptance](docs/testing.md) for the validation scope.

Report suspected vulnerabilities privately to Flamy Studio using the contact information at https://flamy.studio. Please do not post credentials, private object paths, or proof-of-concept details exposing live installations in public issues. Include the affected version, impact, and a minimal reproduction against a test deployment.

This proxy does not implement BookStack user authorization. Public exposure of an allowed private object is a configuration risk; see [the security model](docs/security.md).
