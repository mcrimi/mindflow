# Security Policy

## Local-First Privacy Model

MindFlow is designed to run **100% locally** on your computer:
- **Zero telemetry or analytics** — no crash reports, usage metrics, or map data are ever sent to third-party servers.
- **No external network calls during normal editing** — the only optional network action is the user-initiated **Check for Updates…** flow, which runs `git fetch` against your configured local git remote (`origin`).
- **Local plugin execution** — runtime `.ts` and `.js` plugins placed in your local plugins folder execute inside the MindFlow renderer context with full access to your open document. Only install plugins from sources you trust or write yourself.

## Reporting a Vulnerability

If you discover a security vulnerability in MindFlow (for example, an XSS issue in Markdown/import parsing, an Electron IPC/preload privilege boundary issue, or a command injection issue in the local updater):

1. **Please do not open a public GitHub issue** for security vulnerabilities.
2. Instead, use GitHub's **Private Vulnerability Reporting** feature on the [Security tab](https://github.com/mcrimi/mindflow/security/advisories/new) of this repository.
3. Include a clear description of the issue, reproduction steps, and any suggested fix.

We will acknowledge reports as quickly as possible and coordinate a fix before public disclosure.
