# Security Policy

## Supported Versions

Security fixes are applied to the latest release on `main` and integrated via `develop`.

| Version | Supported |
| ------- | --------- |
| Latest release (`0.9.x`) | Yes |
| Older versions | Best-effort; please upgrade to the latest release |

## Reporting a Vulnerability

If you discover a security vulnerability in Soctra (for example, command injection in media/CLI wrappers, credential leakage in publisher drivers, or unsafe path handling):

1. **Do not** open a public GitHub Issue with exploit details or exposed secrets.
2. Report it privately using GitHub's **Security Advisories** ("Report a vulnerability") on https://github.com/hatimbenayad/soctra/security/advisories/new.
3. Include steps to reproduce, affected file(s), and any suggested fix.

You can expect an initial acknowledgement within a few days.

## Credential, Cookie & Publishing Safety

Soctra is designed to run locally with strict credential isolation:

- **Never commit secrets or cookies** (`cookies.txt`, OAuth tokens, `.env`, or `.soctra_cache/`) to Git.
- **Publishing credentials** (`soctra/publishers/secrets.py`) must be stored in your OS Credential Manager (`keyring`) or `SOCTRA_<PLATFORM>_<KEY>` environment variables — never inside `soctra.toml`.
- **Throwaway accounts for cookies:** By default, Soctra requires no login or cookies. If you pass a `cookies.txt` file to `yt-dlp`, use a throwaway account only.
- **Human-in-the-loop publishing:** `[publish].draft_only` defaults to `true` so automated agents cannot publish live posts without explicit human approval.
- **Blender MCP safety (Mode 3):** Always run `mcp-for-blender` with `BLENDER_MCP_SAFE_MODE=1` and `BLENDER_MCP_DISABLE_TELEMETRY=1`.
