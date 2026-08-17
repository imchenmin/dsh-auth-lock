# dsh-auth-lock

`dsh-auth-lock` adds a responsive privacy lock to the DSH Web GUI. It is intended for a locally hosted or trusted-network DSH installation where the main requirement is preventing casual access to visible project and conversation content when the browser is left unattended.

## Features

- First-run password creation before the DSH interface is exposed.
- Password verification with PBKDF2-SHA-256 (210,000 iterations), a random 128-bit salt, and no plaintext password storage.
- Automatic locking after a configurable period without pointer, keyboard, touch, or wheel activity. The default is 10 minutes.
- Immediate lock button.
- Lock scope:
  - **Global** — protect every project and the no-project screen.
  - **Primary project** — protect only the project selected when this scope is saved.
- Responsive desktop, tablet, and phone layouts, including safe-area padding and mobile bottom-sheet presentation.
- Per-tab unlock state. Closing the tab or browser session requires unlocking again.

## Install

Use an absolute path:

```sh
dsh plugin --profile web add /absolute/path/to/dsh-auth-lock
```

Restart `dsh web`, then refresh the existing DSH Web page. The first page load opens the password-creation screen.

## Use

After unlocking, two controls appear in the upper-right corner:

- **Gear** — open Auth Lock settings.
- **Lock** — lock immediately.

The settings screen controls whether the lock is enabled, the idle timeout (1–1440 minutes), the lock scope, the primary project, and password changes. Changing the password requires the current password.

## Storage

Configuration is stored in browser `localStorage` under `dsh.authLock.v1`. The value contains the salt, derived password hash, timeout, scope, and selected primary-project identifier. The current tab's unlocked state is stored in `sessionStorage` under `dsh.authLock.unlocked.v1`.

Removing site data resets the lock and requires creating a new password.

## Security boundary

This release is a **browser privacy lock**, not server-side authentication or encryption:

- It blocks and makes the DSH application root inert, but a user with browser developer tools can remove or alter client code and local storage.
- It does not encrypt project files, conversations, credentials, or network traffic.
- It does not protect DSH HTTP or WebSocket endpoints from a separate client that can reach the server.
- Do not expose `dsh web` directly to an untrusted network. Use loopback binding or place DSH behind a maintained HTTPS reverse proxy with real authentication when remote access is required.

A true network login gate requires host-level middleware in DSH so index, plugin bundles, API routes, WebSockets, and static resources share one authenticated session. The current DSH web-server registry owns independent routes and does not expose a general middleware layer that an out-of-tree plugin can safely wrap.

## Platform support

The plugin targets the DSH Web GUI and modern browsers with Web Crypto (`crypto.subtle`), `inert`, CSS backdrop filters, and dynamic viewport units. It adapts to desktop and mobile browser viewports. Native mobile apps are outside this package; they can use the Web GUI through a trusted authenticated deployment.
