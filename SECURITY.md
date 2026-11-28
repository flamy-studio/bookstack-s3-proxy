# Security policy

Only the latest maintained release line is intended for security fixes. The 1.1.0 candidate must pass CI and deployment verification before stable promotion.

Report suspected vulnerabilities privately to Flamy Studio using the contact information at https://flamy.studio. Please do not post credentials, private object paths, or proof-of-concept details exposing live installations in public issues. Include the affected version, impact, and a minimal reproduction against a test deployment.

This proxy does not implement BookStack user authorization. Public exposure of an allowed private object is a configuration risk; see [the security model](docs/security.md).
