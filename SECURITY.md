# Security Policy

Marklet runs a content script on every page you visit and stores whatever you clip. It also holds a WebDAV credential if you enable sync. Both make security reports genuinely useful, so thank you for reading this before opening an issue.

## Reporting a vulnerability

**Do not open a public issue, pull request or Discussion for a security problem.**

Use GitHub's private reporting: **Security** tab → **Report a vulnerability** (Security Advisories). Private reporting is enabled on this repository, so the report stays visible only to the maintainers until an advisory is published.

Please include:

- The affected version (`chrome://extensions` shows it) and your browser version.
- Impact: what an attacker gains — data exfiltration, cross-origin read, credential disclosure, code execution, UI spoofing.
- Reproduction: the smallest page or sequence that demonstrates it. A local HTML file is better than a live site.
- Whether sync was enabled, and what the attacker controls: a web page, a bookmark file, a WebDAV server, or the machine itself.

You will get an acknowledgement within **7 days** and an assessment within **30**. This is a volunteer project — there is no bug bounty, and no promise of a paid reward.

## Scope

In scope:

- The extension bundles (`background.js`, `content.js`, `popup.js`, `library.js`, `welcome.js`) and `manifest.json`.
- Anchor, clipping and search logic where a malicious page could influence it.
- The WebDAV sync path, including how a hostile or malformed server response is handled.
- Credential storage, export and logging.
- **Bookmark import** (`src/lib/bookmarks.ts`): the file the report is about is one the user chose, so treat it as untrusted. A hostile file must not produce executable URLs, unbounded memory use, or records that reach outside the library.
- **Archive export** (`src/lib/zip.ts`): entry names must not escape the extraction root (`../`, absolute paths), and a name must not break other extractors.
- **Text export** (Markdown, JSON, citations): values are escaped so that opening the file in another tool cannot run or reinterpret them.

Out of scope:

- Vulnerabilities in Chrome, Edge, or Chromium itself — report those upstream.
- Issues that require an already-compromised browser profile or a malicious extension with equal or greater privileges. Marklet's at-rest encryption is documented as protection against plaintext dumps, not against a compromised profile (see [docs/privacy.md](docs/privacy.md)).
- Missing hardening headers on the project website or repository.
- Reports produced solely by a scanner, with no demonstrated impact.
- Social engineering, or physical access to an unlocked machine.

## Security model in one paragraph

Marklet is local-first. Clips and notes stay in IndexedDB; settings and sync state stay in `chrome.storage.local`. There is no Marklet server, no account and no telemetry. The only outbound traffic is to a WebDAV server the user configures, and that host permission is requested at runtime, per origin, only when sync is switched on. The WebDAV app password is encrypted with AES-GCM 256 (key derived via PBKDF2-SHA-256 from the extension runtime id plus a random local salt) so it never sits in storage as plaintext, and it is stripped from every export. A backup bundle is plain JSON and must be treated as sensitive by the user.

## Handling of a confirmed issue

1. A fix lands on `main` through a private branch and, where possible, a regression test.
2. A patch release is tagged; the changelog entry credits the reporter unless they ask otherwise.
3. The advisory is published after the release is available, including affected versions and mitigation.

## Supported versions

| Version | Supported |
| --- | --- |
| 0.9.x | ✅ |
| ≤ 0.8 | ❌ — please upgrade; there is no backport branch |

Marklet is pre-1.0, so fixes ship in the next release rather than as patches on old lines.
