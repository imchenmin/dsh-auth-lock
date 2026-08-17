# Changelog

All notable changes to this project are documented here.

The project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- GitHub project documentation, security policy, contribution guide, CI, and release metadata.
- Safe return-to-page behavior for protected HTML routes after authentication.

### Security

- Password-change attempts now share the login failure limiter.

## [0.1.0] - 2026-08-17

### Added

- Host-side password authentication for DSH HTTP, API, SSE, and WebSocket routes.
- Responsive browser setup, login, settings, lock, and password-change UI.
- `scrypt` password verifier storage with random salts.
- HttpOnly SameSite Session cookies, idle expiration, absolute expiration, and login failure limiting.
- CLI forgotten-password reset through `dsh-auth-lock-reset`.
- Generic WebServer policy integration without dependencies on mobile or remote-control plugins.
