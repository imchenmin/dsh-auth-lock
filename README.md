# dsh-auth-lock

`dsh-auth-lock` is a dual-face DSH plugin: its Host entry authenticates HTTP, API, and WebSocket access, while its browser entry provides responsive setup, login, settings, and manual-lock screens.

## Requirements

This Host-authenticated version requires a DSH build whose `@deepseek-ai/dsh-host-webserver` exposes the `webserver/request` and `webserver/upgrade` Cordis waterfalls. The plugin fails to protect existing DSH routes on older builds that do not contain those extension points.

Auth Lock depends only on the DSH WebServer policy extension point. It does not import, configure, or require a mobile, remote-control, pairing, API, or UI plugin. Every independently registered HTTP or upgrade route receives the same Host authentication policy automatically.

## Features

- First-run Host password setup with a 4–16 character limit and no complexity rules.
- Password verification with Node `scrypt` (`N=32768`, `r=8`, `p=1`), a random 128-bit salt, and constant-time verifier comparison.
- Owner-only Host state at `$DSH_HOME/auth-lock.json` by default.
- Random 256-bit opaque login tokens; only SHA-256 token keys are retained in Host memory.
- HttpOnly, SameSite=Strict authentication cookie.
- Configurable idle expiration from 1 to 1440 minutes, with a 24-hour absolute session limit.
- Login failure limiting per remote address: eight failures in a 15-minute window.
- Same-origin validation for state-changing authentication routes.
- HTTP policy covering DSH API requests through the WebServer request waterfall.
- WebSocket policy covering DSH live connections through the upgrade waterfall.
- Responsive desktop, tablet, and phone layouts, including safe-area padding and mobile bottom-sheet presentation.
- Immediate Host logout and lock from a compact right-edge control rail that stays clear of the conversation header.
- Automatic page reload after setup or login so API, SSE, and WebSocket clients restart with the new Host cookie instead of retaining a failed pre-authentication connection.

## Install

Use an absolute path:

```sh
dsh plugin --profile web add /absolute/path/to/dsh-auth-lock
```

Restart `dsh web`, then refresh the existing DSH Web page. The first page load opens Host password setup.

## Host routes

The Host entry owns these JSON routes:

- `GET /auth-lock/status`
- `POST /auth-lock/setup`
- `POST /auth-lock/login`
- `POST /auth-lock/logout`
- `POST /auth-lock/password`
- `POST /auth-lock/settings`

State-changing requests require a same-origin `Origin` header. Request bodies are limited to 16 KiB. The Settings screen changes the password only after the Host verifies the current password; a successful change revokes every previous login session and issues a fresh cookie to the requesting browser.

## Forgotten-password reset

A forgotten password cannot be recovered from the stored `scrypt` verifier. The package installs an administrator command that removes only the Auth Lock state file:

```sh
# Stop dsh web first.
dsh plugin --profile web exec dsh-auth-lock-reset --yes
# Restart dsh web, then create a new password in the browser.
```

When the plugin uses a custom Host state path, pass it explicitly:

```sh
dsh plugin --profile web exec dsh-auth-lock-reset -- --path /absolute/path/auth-lock.json --yes
```

The command refuses to change anything without `--yes`, is idempotent when the file is already absent, and must be followed by a DSH restart so the in-memory verifier and all sessions disappear. The locked login screen displays this recovery sequence so a user who has forgotten the password knows that reset requires access to the computer running DSH.

## Public boot resources

The SPA shell, ordinary static assets, and client plugin bundles remain readable before login so the browser can load and display the login UI. DSH API calls and every HTTP upgrade require an authenticated Host session. This prevents project and conversation access through the normal DSH transports, but it does not hide the public JavaScript application code.

## Storage and sessions

The Host stores only the password salt, verifier, and idle timeout in `$DSH_HOME/auth-lock.json`. The file is created under an owner-only directory with mode `0600` and replaced atomically.

Login sessions are process-memory state. Restarting `dsh web` invalidates every session. Closing the browser does not immediately remove the Host session, but the cookie and Host idle/absolute limits bound reuse.

## Security boundary

- The plugin authenticates DSH's built-in HTTP API and WebSocket transports when installed on a middleware-capable DSH build.
- It does not encrypt project files, conversations, credentials, or network traffic.
- Plain HTTP exposes login traffic to the network. Use loopback access or an HTTPS reverse proxy for remote or LAN deployments.
- The `Secure` cookie attribute is enabled automatically on TLS sockets and can be forced with Host config `secureCookie: true` when TLS terminates before DSH.
- The current implementation keeps sessions in one process and does not support clustering or shared session storage.
- Static application and plugin resources are intentionally public so an unauthenticated browser can render login. Deployments that need source-resource confidentiality require an authenticated reverse proxy in front of DSH.

## Platform support

The browser entry targets modern desktop and mobile browsers. The Host entry requires Node's `scrypt`, timing-safe comparison, and the DSH WebServer policy waterfalls.
