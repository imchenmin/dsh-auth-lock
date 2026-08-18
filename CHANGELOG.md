# Changelog

All notable changes to this project are documented here.

The project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- A Chinese/English selector in **Settings → Access Lock**; the persisted choice updates every Auth Lock UI surface after an automatic reload.
- Explicit `language: zh | en` first-run default configuration, defaulting to Chinese.
- Bilingual zh/en runtime dictionaries and a standalone **Access Lock** section in the DSH Settings panel.
- Separate English `README.md` and Chinese `README.zh.md` documentation.
- Incompatible DSH builds remain bootable and show explicit inactive/uninstall guidance instead of failing the Web profile.
- GitHub project documentation, security policy, contribution guide, CI, and release metadata.
- Safe return-to-page behavior for protected HTML routes after authentication.

### Security

- First-run setup is restricted to loopback unless explicitly enabled for one bootstrap run.
- Password-change attempts share the login failure limiter.
- Expensive password derivations are serialized per remote address.
- Only static client bundle paths remain public under `/plugins`; dynamic endpoints such as `/plugins/events` require authentication.

## [0.1.0] - 2026-08-17

### Added

- Host-side password authentication for DSH HTTP, API, SSE, and WebSocket routes.
- Responsive browser setup, login, settings, lock, and password-change UI.
- `scrypt` password verifier storage with random salts.
- HttpOnly SameSite Session cookies, idle expiration, absolute expiration, and login failure limiting.
- CLI forgotten-password reset through `dsh-auth-lock-reset`.
- Generic WebServer policy integration without dependencies on mobile or remote-control plugins.
