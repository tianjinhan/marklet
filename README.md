# Marklet

**English** · [简体中文](README.zh-CN.md)

**Highlight, note & recall.** A local-first web clipper for Chrome and Edge: the sentence you save stays highlighted on the page, your library is searchable offline, and "sync" means a folder on a WebDAV server you already own — not an account on ours.

![version](https://img.shields.io/badge/version-0.9.0-2f6f4e)
![license](https://img.shields.io/badge/license-MIT-blue)
![manifest](https://img.shields.io/badge/Manifest-V3-4285F4)
![chrome](https://img.shields.io/badge/Chrome-116%2B-4285F4)
![edge](https://img.shields.io/badge/Edge-116%2B-0078D7)
![i18n](https://img.shields.io/badge/UI-English%20%7C%20中文-8a6d3b)

<!-- Uncomment once the repository is public:
[![CI](https://github.com/tianjinhan/marklet/actions/workflows/ci.yml/badge.svg)](https://github.com/tianjinhan/marklet/actions/workflows/ci.yml)
-->

No account. No Marklet servers. No telemetry. Everything you clip lives in your browser's IndexedDB.

Most read-it-later tools make you choose between two bad options: a cloud account that owns your reading history, or a Markdown dump that forgets the page. Marklet takes a third path — the clip is stored locally *and* still painted on the page when you come back, so a highlight is a place you can return to rather than a row in a database.

- **Save first, annotate after.** Clicking the floating quote marks files the card immediately; the note is optional and never blocks the save.
- **Highlights survive the revisit.** Anchors store the exact quote plus prefix/suffix context, so the sentence is still painted after a reload, a route change, or a layout shift.
- **Search that understands Chinese.** A local inverted index with CJK bigram tokenization — no server, no embeddings, ~140 ms over 10k cards on a laptop.
- **Sync you can audit.** One JSON bundle in your own WebDAV folder, with conflict review, daily snapshots and one-step undo instead of silent last-write-wins.

## Contents

- [How it compares](#how-it-compares)
- [What Marklet deliberately does not do](#what-marklet-deliberately-does-not-do)
- [Install](#install)
- [Everyday use](#everyday-use)
- [Optional WebDAV sync](#optional-webdav-sync)
- [Privacy and security](#privacy-and-security)
- [Under the hood](#under-the-hood)
- [Development](#development)
- [Contributing](#contributing)
- [Roadmap](#roadmap)
- [License](#license)

## How it compares

| | Highlight stays on the page | Account required | Cross-device sync | Page & image clips | Full-text search | Price |
| --- | --- | --- | --- | --- | --- | --- |
| **Marklet** | ✅ | **none** | WebDAV you own | ✅ both | ✅ local index, CJK-aware | Free, MIT |
| Glasp | ✅ | Yes | Cloud, automatic | ⚠️ saves the page | ⚠️ library search | Free / Pro ~$15 per month |
| Hypothesis | ✅ | Yes (free tier) | Groups, cloud | ❌ | ⚠️ limited | Free; paid LMS plans |
| Readwise Reader | ✅ via extension | Yes | Cloud + export | ✅ read-later | ✅ | From ~$8 per month |
| Obsidian Web Clipper | ❌ writes files, no repaint | None | Obsidian Sync or DIY | ⚠️ page → Markdown | via Obsidian | Free |
| Raindrop.io | ✅ | Yes | Cloud | ❌ bookmarks + highlights | ✅ | Free / Pro |
| Memex | ✅ | None | Optional | ✅ | ✅ | Free, open source |

A few honest notes on that table:

- **Marklet's real edge** is the combination: *no account* + *highlights that repaint* + *sync to your own storage* + *a search index that works on Chinese text*. Plenty of tools beat it on any single row — Readwise on review, Glasp on export, Hypothesis on collaborative annotation.
- If you already live inside Obsidian, use Obsidian Web Clipper; Marklet does not write Markdown into a vault, it keeps a searchable database instead.
- Competitor rows are drawn from their public descriptions as of December 2026 and will drift. Treat them as "where to look next", not as a scoreboard.

## What Marklet deliberately does not do

Good tooling is mostly a list of decisions not to do something. These are ours, stated up front so nobody installs the wrong thing:

- **Chrome and Edge only.** MV3, `minimum_chrome_version: 116`. There is no Firefox or Safari build.
- **No PDF or ePub annotation.** Web pages only, for now.
- **No mobile app.** Nothing to sync to on a phone.
- **No AI.** No summaries, no embeddings, no chat. A bring-your-own-key feature is planned and will be off by default.
- **Sync is not real-time.** It is one JSON bundle with per-item last-write-wins plus a manual conflict queue — not a CRDT. Two devices that edit offline will produce conflicts you review by hand.
- **No password reset, because there is no account.** If your browser profile disappears and you never exported or synced, the library is gone. Export is one click; please use it.
- **Encryption is at rest, not a vault.** The WebDAV credential is AES-GCM encrypted in storage, but the key derives from the extension runtime id and a local salt. It keeps plaintext out of storage dumps, DevTools and backups; it does not survive a compromised browser profile. See [docs/privacy.md](docs/privacy.md).
- **Anchors are best-effort.** A page that gets rewritten may lose a highlight. The card is never lost — it stays in the library and can be edited or re-linked.
- **Two UI languages.** English and 简体中文. No others yet.

## Install

### From a release (recommended)

1. Download `marklet-<version>.zip` from [Releases](https://github.com/tianjinhan/marklet/releases/latest).
2. Unzip it anywhere permanent — the folder is the extension, do not delete it afterwards.
3. Open `chrome://extensions` (or `edge://extensions`) and switch on **Developer mode**.
4. Click **Load unpacked** and pick the unzipped folder.
5. Pin Marklet to the toolbar. The welcome page opens once with three sample cards to try.

> Marklet is not on the Chrome Web Store or Edge Add-ons yet, so loading unpacked is the only supported path. Store review is in the [roadmap](docs/roadmap.md). Never install a `.crx` from a third party.

### From source

```bash
git clone https://github.com/tianjinhan/marklet.git
cd marklet
npm install
npm run build      # esbuild -> dist/
```

Then load `dist/` as an unpacked extension. Re-run `npm run build` after changing source; reload the extension card in `chrome://extensions`.

### Permissions it asks for, and why

| Permission | Why |
| --- | --- |
| `storage` | Settings, sync state, history |
| `contextMenus` | Right-click → clip selection / page / image |
| `alarms` | Scheduled sync |
| `<all_urls>` content script | Needed to render highlights on any page you clip |
| optional host permission | **Only** the WebDAV server you type in, requested when you enable sync |

There is no analytics SDK, no remote config, no ad code. The extension makes no network request until you turn sync on.

## Everyday use

| Gesture | What happens |
| --- | --- |
| Select text → click the floating quote | Card is saved instantly; a page toast offers note, tags, undo, open library |
| `Alt+Shift+M` | Same as above, keyboard-only |
| Right-click → *Clip this page* | Readability-style extraction saved as one searchable card |
| Right-click an image → *Save image* | Image card with alt text and source page |
| `Alt+Shift+L` | Open the card library |
| `mk` + space in the address bar | Search your cards from the omnibox; Enter opens the library, a suggestion opens the source |
| `/` or `Ctrl/⌘+F` | Focus search in the library |
| `Esc` | Back out one layer: overlay → selection → query → filters |
| Popup → *Today's recall* | Three old cards, deterministic per day, spaced by your review history |

The library has two views: a day-grouped **workbench** timeline and a **card wall**. Both stack filters — collection, tag, source, plus presets for *all / no note / last 7 days / duplicates* — and support selection mode for bulk export or delete. Deleting sends a card to the trash, where it stays for 30 days before being purged.

## Optional WebDAV sync

Off by default. When you enable it, Marklet writes one bundle plus daily snapshots into a folder you choose:

```
<server>/<folder>/
├─ marklet-backup.json        # clips + collections
└─ snapshots/
   ├─ 2026-12-04.json
   └─ 2026-12-05.json         # one per day, same-day sync overwrites
```

Setup, using Nutstore (坚果云) as the example:

1. Nutstore → Account → Security → **Add app password**. Use the app password, never your login password.
2. Marklet → Settings → Sync (WebDAV): server `https://dav.jianguoyun.com/dav/`, your account, that app password.
3. Turn on **Auto sync**. The first sync asks Chrome for access to *that host only*.
4. Adjust the folder if you like; default is `marklet`.

Other servers that work: Nextcloud (`https://host/remote.php/dav/files/<user>/`), Synology, Alist, or a self-hosted WebDAV over plain `http://` on your LAN.

What makes it safer than a naive sync loop:

- **One sync at a time.** A Web Locks mutex means a second trigger returns `busy` instead of racing the first.
- **Conflicts are queued, not overwritten.** When both devices changed the same card (or collection), you pick *keep local*, *keep cloud*, or *keep both*.
- **Tombstones, so deletes stay deleted.** A card you trashed is not resurrected by the other device.
- **Daily snapshots with preview.** Restoring shows a diff (added / updated / removed / unchanged, plus samples), writes a checkpoint first, and offers one undo.
- **Credentials never travel.** The password is encrypted at rest and is stripped from every export.

The full contract — merge rules, lock semantics, failure codes, non-goals — is in [docs/sync.md](docs/sync.md).

## Privacy and security

Clips, notes, tags and collections live in IndexedDB; settings and sync state live in `chrome.storage.local`. Nothing leaves the device unless you export a backup or enable WebDAV sync, and sync talks only to the server you configured.

- No account, no Marklet server, no analytics, no tracking.
- The backup bundle is plain JSON — treat it as sensitive. Do not paste it into a public gist.
- Turning sync off does not delete anything already on your server; clean that up in your own storage.
- Found a vulnerability? Please read [SECURITY.md](SECURITY.md) and report privately instead of opening a public issue.
- Full policy: [docs/privacy.md](docs/privacy.md).

## Under the hood

```
src/
├─ background.ts        # MV3 service worker: context menu, commands, the single data writer
├─ content/index.ts     # selection UI + persistent highlights (closed Shadow DOM)
├─ popup/               # recent clips, quick search, daily recall
├─ library/             # full-page app: workbench / wall / trash / settings
├─ ui/common.tsx        # shared components, theme and i18n hooks
└─ lib/
   ├─ db.ts             # Dexie (IndexedDB), soft delete, collections, backup merge
   ├─ anchor.ts         # text anchoring: exact + prefix/suffix + offset, graceful degradation
   ├─ clipper.ts        # article extraction, canonical / OG / JSON-LD metadata
   ├─ cite.ts           # GB/T 7714-2015 and APA 7 citation export
   ├─ search.ts         # tokenizer, inverted index, IDF scoring
   ├─ sync.ts           # WebDAV client, lock, history, conflicts, tombstones
   ├─ snapshots.ts      # daily snapshots, diff, restore, checkpoint and undo
   ├─ crypto.ts         # AES-GCM helpers for credentials at rest
   ├─ export.ts         # Markdown and JSON bundle
   ├─ settings.ts       # preferences + legacy plaintext password migration
   └─ url.ts            # URL normalization + Text Fragment links
```

Design decisions worth knowing before you touch the code:

- **Content scripts never touch IndexedDB.** Every read and write goes through the background worker, which keeps a single writer and makes cross-tab consistency tractable.
- **Highlights use the CSS Custom Highlight API.** No DOM mutation, no `<mark>` wrappers polluting anchor offsets. A `<mark>` fallback exists for engines without the API but is not used on Chrome 116+.
- **Anchors are `exact + prefix + suffix + offset`.** When a page changes, the anchor is re-located by context score and degrades quietly; the card is never dropped.
- **Permissions are minimal by construction.** No host permission up front; the optional one is requested per server, only when sync is switched on.

## Development

Node.js 20 or newer.

| Command | What it does |
| --- | --- |
| `npm run build` | Bundle `src/` + copy `static/` into `dist/` |
| `npm run typecheck` | `tsc --noEmit`, strict |
| `npm test` | Vitest suites — 81 tests over core, sync, duplicates and snapshots |
| `npm run icons` | Regenerate PNG icons, pure Node, no dependencies |
| `npm run verify` | typecheck + test + build — run this before every commit |

CI (`.github/workflows/ci.yml`) runs `npm ci` → typecheck → test → build on every push to `main` and every pull request, and uploads `dist/` as an artifact. Tagging a release runs `.github/workflows/release.yml`, which zips the build and opens a draft GitHub Release for you to inspect before publishing.

The test suites are pure logic — no browser, no mocks of `chrome.*` beyond small fakes — so `npm test` is fast and is the first thing to run when something breaks.

## Contributing

Issues and pull requests are welcome. Two things to read first: [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for the house rules.

Quick version:

```bash
git checkout -b fix/omnibox-pinyin
npm run verify          # must be green before you push
git commit -m "fix(omnibox): match pinyin initials"
git push -u origin fix/omnibox-pinyin
```

Then open a pull request that says what changed, which issue it closes, and how you tested it. `main` is protected — everything, including maintainer changes, arrives as a reviewed pull request with green CI. If you want something small to start with, look for [`good first issue`](https://github.com/tianjinhan/marklet/labels/good%20first%20issue).

## Roadmap

Shipping 0.9 today. Next:

- **1.0** — store submission (Edge Add-ons first, then Chrome Web Store), store screenshots and listing copy, a public privacy page at a stable URL.
- **After 1.0** — optional bring-your-own-key AI (off by default, per-origin permission, key stored locally), Firefox build, PDF annotation, incremental search index.

Non-goals for the foreseeable future: accounts, a Marklet-hosted sync service, telemetry, mobile apps. Details and reasoning: [docs/roadmap.md](docs/roadmap.md).

## License

[MIT](LICENSE) © 2026 tianjinhan
