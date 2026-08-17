# Contributing

Thanks for helping improve `dsh-auth-lock`.

## Before opening a change

- Use GitHub Issues for bugs and feature proposals.
- Use the private process in [`SECURITY.md`](SECURITY.md) for vulnerabilities.
- Keep Auth Lock independent from specific mobile, remote-control, pairing, or UI plugins. Cross-plugin protection must use the generic DSH WebServer policy waterfalls.
- Do not weaken Host-side enforcement in favor of browser-only checks.

## Development

Requirements:

- Node.js `^22.19.0 || >=24.0.0`
- A DSH build exposing `webserver/request` and `webserver/upgrade`

Run checks:

```sh
npm test
npm run check
```

Inspect publication contents:

```sh
npm pack --dry-run
```

Install a local checkout into a test Profile:

```sh
dsh plugin --profile web add /absolute/path/to/dsh-auth-lock
dsh --profile web --dump-config
dsh web
```

## Pull request expectations

- Add or update tests for every Host authentication behavior.
- Test denial and success paths through the policy listener or route handler.
- Keep state-changing endpoints same-origin protected and body-bounded.
- Never store plaintext passwords or raw session tokens.
- Update README and security documentation when behavior, commands, routes, defaults, or limitations change.
- Keep published runtime files listed in `package.json#files`.
- Do not commit credentials, cookies, `$DSH_HOME` data, tarballs, or local Profile files.

## Commit style

Use concise imperative commit messages, for example:

```text
fix: revoke sessions after password change
feat: add password reset guidance
```
