# Marklet

**English** · [简体中文](README.zh-CN.md)

A local-first web clipper and highlighter for Chrome and Edge. It saves selections, pages and images to the browser, and re-applies your highlights when you come back to a page.

![version](https://img.shields.io/badge/version-0.9.2-2f6f4e)
![license](https://img.shields.io/badge/license-MIT-blue)
![manifest](https://img.shields.io/badge/Manifest-V3-4285F4)
![chrome](https://img.shields.io/badge/Chrome%20%2F%20Edge-116%2B-4285F4)
[![CI](https://github.com/tianjinhan/marklet/actions/workflows/ci.yml/badge.svg)](https://github.com/tianjinhan/marklet/actions/workflows/ci.yml)

![The library: the pinned group on top, a selection with its tag, collection and pin actions, and a page card whose body hit links back to the sentence](docs/images/library-en.png)

*Pinned cards sit in their own group; the selection bar tags, files and pins in one step; a page card's body hit opens at the sentence it matched. Sample content is illustrative.*

There is no account, no Marklet server and no telemetry; clipped content stays in the browser's IndexedDB. Sync is optional and writes to a WebDAV server you already have.

## What it does

- Save a selection in one click; notes and tags can be added afterwards and never block the save.
- Saved highlights are re-applied on reload, route change and layout shift. The anchor stores the quote plus its prefix and suffix, so the sentence survives a re-render.
- Clip a whole page (article extraction) or a single image, with its alt text and source page.
- Offline full-text search over the library, including Chinese text via CJK bigram tokenization. Roughly 140 ms over 10,000 cards on a laptop. A body hit shows the sentence around it on the card, and clicking that excerpt opens the page at the same spot through a Text Fragment.
- Library with a day-grouped timeline and a card wall, collections, tags, filters and bulk actions. Selecting cards lets you export, tag, move to a collection or pin them in one step. The settings page lists each collection with its live card count, sorts by count or by name, and jumps into it; deleting a collection keeps its cards. Deleted cards stay in the trash for 30 days.
- Daily recall: three older cards per day, chosen deterministically and spaced by review history. Pinned cards take the slots first.
- Export to Markdown or JSON, and citations in GB/T 7714-2015 and APA 7.
- Optional WebDAV sync with conflict review, daily snapshots and one-step undo.
- English and Simplified Chinese UI.

![The same cards in the wall view, with one card's action row open on hover](docs/images/card-wall-en.png)

*The wall keeps the pinned card first; the action row appears on hover.*

## Limitations

- **Chrome and Edge only.** MV3, `minimum_chrome_version: 116`. No Firefox, Safari or mobile build.
- **No PDF or ePub annotation.** Web pages only, for now.
- **No AI features.** No summaries, no embeddings, no chat.
- **Sync is not real-time.** One JSON bundle, per-item last-write-wins, plus a conflict queue you review by hand. It is not a CRDT, so two devices editing offline will produce conflicts.
- **No password reset, because there is no account.** If the browser profile is lost and you never exported or synced, the library is gone. Export is one click.
- **Credentials are encrypted at rest, not sealed against a compromised profile.** The WebDAV password is AES-GCM encrypted, but the key derives from the extension runtime id and a local salt. It keeps plaintext out of storage dumps, DevTools and backups; it does not survive someone taking the whole browser profile. See [docs/privacy.md](docs/privacy.md).
- **Highlights can be lost on a rewritten page.** The card is never lost; it stays in the library and can be re-linked.
- **Two UI languages.** English and 简体中文.

## Installation

Requires Chrome or Edge 116 or later. Marklet is not on the Chrome Web Store or Edge Add-ons yet, so loading it unpacked is the only supported path; store review is tracked in [docs/roadmap.md](docs/roadmap.md). Do not install a `.crx` from a third party.

### From a release

1. Download `marklet-<version>.zip` from [Releases](https://github.com/tianjinhan/marklet/releases/latest).
2. Unzip it to a permanent location — that folder is the extension, so do not delete it later.
3. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
4. Click **Load unpacked** and select the unzipped folder.
5. Pin Marklet to the toolbar. The welcome page opens once with three sample cards.

### From source

Requires Node.js 20 or later.

```bash
git clone https://github.com/tianjinhan/marklet.git
cd marklet
npm install
npm run build
```

Then load `dist/` as an unpacked extension. Re-run `npm run build` after changing source and reload the extension.

## Usage

| Action | Result |
| --- | --- |
| Select text, then click the quote button | Save the selection; a toast offers note, tags, undo and the library |
| `Alt+Shift+M` | Save the selection from the keyboard |
| Right-click → *Clip this page* | Save the extracted article as one card |
| Right-click an image → *Save image* | Save the image with its alt text and source |
| `Alt+Shift+L` | Open the library |
| `mk` + space in the address bar | Search your cards; Enter opens the library, a suggestion opens the source page |
| `/` or `Ctrl/⌘+F` | Focus search in the library |
| `Esc` | Close the overlay, then clear selection, query and filters |
| Popup → *Today's recall* | Open the three cards picked for today |
| Library → select one card → *Export Markdown* | One `.md` file with YAML front matter, ready for a vault; several cards export as one digest |
| Settings → *Import bookmarks (HTML)* | Read a browser's exported bookmark file; each link becomes a page card, its innermost folder becomes a collection, links already in the library are skipped |
| Card → *Pin* | Keep a card at the top of the timeline and in the wall; pinned cards also feed the daily recall first |
| Card → *Copy as Markdown* | The same front-matter text as the single-card export, on the clipboard |
| Settings → *Export card folder (ZIP)* | Every card as its own `.md` with the same front matter, in one archive |

## Search

The search box, the `mk` address-bar entry and the popup all accept filters next to the words:

| Filter | Matches |
| --- | --- |
| `tag:design` | Cards carrying that tag; quote the value if it has a space (`tag:"content design"`) |
| `site:news.ycombinator.com` | Cards from that host, or any subdomain of it; a site name works too (`site:"hacker news"`) |
| `is:untagged` | Cards with no tags yet |

Filters combine with each other and with text: `tag:design 删减 site:douban.com` returns cards that carry the tag, come from douban and contain the text. A filter on its own lists its cards newest first. An unrecognised `is:` value is treated as ordinary text rather than silently filtering everything out.

## Sync

Sync is off by default. When enabled, Marklet keeps one bundle plus a daily snapshot in a folder you choose:

```
<server>/<folder>/
├─ marklet-backup.json        # cards and collections
└─ snapshots/
   ├─ 2026-12-04.json
   └─ 2026-12-05.json         # one per day; same-day sync overwrites
```

To set it up, go to **Settings → Sync (WebDAV)**, enter the server URL, your account and an app password, then turn on **Auto sync**. Marklet requests access to that host only, and only at that point. With Nutstore (坚果云), create an app password under Account → Security first; never use your login password.

Servers known to work: Nextcloud (`https://host/remote.php/dav/files/<user>/`), Synology, Nutstore, Alist, and self-hosted WebDAV over plain `http://` on a LAN.

How the sync layer behaves:

- **One run at a time.** A Web Locks mutex makes a second trigger return `busy` instead of racing the first.
- **Conflicts are queued, not overwritten.** When both devices changed the same card or collection, you choose keep local, keep cloud or keep both. Card and collection queues are capped and reviewed separately.
- **Deletes stay deleted.** Tombstones propagate the removal, so another device does not bring the card back.
- **Restoring is reversible.** A restore shows added, updated, removed and unchanged counts plus samples, writes a checkpoint first, and offers one undo.
- **Credentials never travel.** The password is encrypted at rest and stripped from every export.

Merge rules, lock semantics and failure codes: [docs/sync.md](docs/sync.md).

## Privacy

Cards, notes, tags and collections live in IndexedDB; settings and sync state live in `chrome.storage.local`. Nothing leaves the device unless you export a backup or enable sync, and sync only talks to the server you configured.

- Exported backups are plain JSON, so treat them as sensitive. Do not paste one into a public gist.
- Turning sync off does not delete files already on your server.
- To report a vulnerability, follow [SECURITY.md](SECURITY.md) and report privately instead of opening a public issue.

Full policy: [docs/privacy.md](docs/privacy.md).

## Permissions

| Permission | Purpose |
| --- | --- |
| `storage` | Settings, sync state and history |
| `contextMenus` | Right-click actions |
| `alarms` | Scheduled sync |
| `<all_urls>` content script | Display highlights on any page you clip |
| Optional host permission | Access your WebDAV server, requested only when sync is enabled |

There is no analytics SDK, no remote config and no ad code. The extension makes no network request until sync is turned on.

## Development

Node.js 20 or newer.

| Command | Description |
| --- | --- |
| `npm run build` | Bundle `src/` and copy `static/` into `dist/` |
| `npm run typecheck` | `tsc --noEmit`, strict |
| `npm test` | Vitest suites: 90 tests over core, sync, duplicates, snapshots and packaging |
| `npm run icons` | Regenerate the PNG icons, pure Node, no dependencies |
| `npm run verify` | Type-check, test and build; run this before every commit |

CI runs `npm ci`, type-check, tests and build on every push to `main` and every pull request, and uploads `dist/` as an artifact. A tag push runs the release workflow, which zips the build and opens a draft GitHub Release for a maintainer to inspect and publish.

Tests are pure logic with small fakes for `chrome.*`, so `npm test` is fast and is the first thing to run when something breaks.

Structure:

```
src/
├─ background.ts   # MV3 service worker: context menu, commands, the single data writer
├─ content/        # Selection UI and persistent highlights
├─ popup/          # Recent clips, quick search, daily recall
├─ library/        # Library and settings pages
├─ ui/             # Shared components, theme and i18n hooks
└─ lib/            # Storage, anchoring, extraction, search, sync, snapshots, export, zip
```

Two decisions worth knowing before touching the code. Content scripts never touch IndexedDB; every read and write goes through the background worker, which keeps a single writer. And highlights use the CSS Custom Highlight API rather than wrapping text in `<mark>`, so the DOM is not modified and anchor offsets stay valid.

How a saved quote is stored and found again — text map, capture candidates, scoring, constants, and the cases where recovery fails: [docs/anchoring.md](docs/anchoring.md).

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for the house rules, then run `npm run verify` before pushing.

Marklet is maintained by [@tianjinhan](https://github.com/tianjinhan) and [@carrot2333](https://github.com/carrot2333); roles and what each covers are in [CONTRIBUTORS.md](CONTRIBUTORS.md).

`main` is protected: every change, including maintainer changes, arrives as a pull request with green CI and one approval. If you want something small to start with, look for [`good first issue`](https://github.com/tianjinhan/marklet/labels/good%20first%20issue).

## Roadmap

- **1.0** — store submission, Edge Add-ons first and then the Chrome Web Store; store screenshots and listing copy; a privacy page at a stable URL.
- **After 1.0** — opt-in AI with your own API key, Firefox build, PDF annotation, incremental search indexing.

Not planned: accounts, a Marklet-hosted sync service, telemetry, mobile apps. Reasoning: [docs/roadmap.md](docs/roadmap.md).

## License

[MIT](LICENSE) © 2026 tianjinhan
