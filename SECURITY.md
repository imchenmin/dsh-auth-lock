# Security Policy

## Supported versions

Security fixes are provided for the latest released version of `dsh-auth-lock`. DeepSeek Harness is evolving rapidly, so a fix may also require a newer DSH build when the affected behavior belongs to a Host extension point.

## Reporting a vulnerability

Please do not open a public GitHub Issue for a vulnerability that could expose passwords, cookies, DSH data, Host operations, or an authentication bypass.

Report privately through GitHub Security Advisories:

1. Open the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Include the affected version or commit, DSH version, deployment topology, reproduction steps, and expected impact.

If private reporting is unavailable, open a minimal Issue asking the maintainer to enable a private contact channel. Do not include exploit details in that Issue.

## Security scope

The project treats the following as security-sensitive:

- bypass of `webserver/request` or `webserver/upgrade` authentication;
- session fixation, theft, replay, or failure to revoke sessions;
- password verifier disclosure or plaintext password retention;
- cross-origin state changes;
- unauthenticated access to DSH API, SSE, WebSocket, or third-party Host routes;
- reset-command deletion outside the configured Auth Lock state file.

The following are documented deployment limitations rather than vulnerabilities by themselves:

- static SPA, JavaScript, CSS, and plugin bundles are public before login;
- plain HTTP does not protect passwords or cookies in transit;
- sessions and rate-limit state are single-process memory;
- the plugin is single-user and does not provide roles, ACLs, OAuth, or OIDC;
- a person who controls the DSH Host and `$DSH_HOME` can reset Auth Lock.

## Deployment guidance

- Complete first-run password setup from the Host loopback address. Do not expose an unconfigured instance remotely.
- Keep DSH bound to loopback when possible.
- Use an HTTPS reverse proxy or an encrypted trusted tunnel for remote access.
- Set `secureCookie: true` when TLS terminates before the DSH process.
- Pin the plugin to a release or commit.
- Keep DSH and the plugin updated together.
