<p align="center">
  <img src="static/icons/icon128.png" alt="Marklet" width="80" />
</p>

<h1 align="center">Marklet</h1>

<p align="center">
  <strong>Save a sentence from a page. It is still there, highlighted, when you come back.</strong>
</p>

<p align="center">
  <a href="#what-it-does">What it does</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#usage">Usage</a> ·
  <a href="#search">Search</a> ·
  <a href="#sync">Sync</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#development">Development</a> ·
  <a href="#license">License</a>
</p>

<p align="center">
  <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.9.3-2f6f4e" alt="version" />
  <img src="https://img.shields.io/badge/license-MIT-blue" alt="license" />
  <a href="https://github.com/tianjinhan/marklet/actions/workflows/ci.yml"><img src="https://github.com/tianjinhan/marklet/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

---

This repository is the extension itself: an MV3 manifest, four pages and the libraries behind them. There is no backend; whatever you clip stays in the browser.

![The library: a pinned card above the day-grouped timeline, a selection bar with tag, collection and pin actions, and a page clip whose body hit links back to the sentence](docs/images/library-en.png)

## What it does

- **Clip a selection.** Click the quote button, or press `Alt+Shift+M`. A note and tags can follow in the toast; they never hold up the save.
- **Come back and find it.** Highlights are re-drawn on reload, route change and layout shift. The anchor keeps the quote plus the words either side of it, so a re-rendered page does not lose the sentence.
- **Clip a whole page or one image.** Article extraction for pages; alt text and source page for images.
- **Search offline, Chinese included.** About 140 ms over 10,000 cards on a laptop. When a term hits a page clip's stored text, the card shows that sentence and clicking it opens the page at the same sentence.
- **Keep the library in order.** A day-grouped timeline and a card wall, collections, tags, filters, bulk edits, a 30-day trash, and a daily recall of three older cards.
- **Take it with you.** Markdown with front matter, JSON, GB/T 7714-2015 and APA 7 citations, or one `.md` per card in a zip.
- **Sync to your own server.** WebDAV only and off by default: conflict review, daily snapshots, one-step undo.

![The same cards in the wall view, with one card's action row open on hover](docs/images/card-wall-en.png)

## Installation

> [!NOTE]
> Marklet is not on the Chrome Web Store or Edge Add-ons. Loading it unpacked is the only supported path for now.

![Three steps: unzip the release, open the extensions page, click Load unpacked](docs/images/install-en.png)

Chrome or Edge 116 or newer.

### From a release

1. Download `marklet-<version>.zip` from [Releases](https://github.com/tianjinhan/marklet/releases/latest).
2. Unzip it somewhere permanent. That folder is the extension.
3. Open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, click **Load unpacked**, and pick the folder.

Pin it in the toolbar. A welcome page opens once, with three sample cards.

### From source

```bash
git clone https://github.com/tianjinhan/marklet.git
cd marklet
npm install
npm run build     # writes dist/
```

Load `dist/` the same way. After a source change, `npm run build` again and reload the extension.

## Usage

Three things most people do:

1. Select a sentence, click the quote button, write a note in the toast. The toast closes on its own.
2. Press `Alt+Shift+L` for the library, or type `mk` in the address bar to search from any tab.
3. Select several cards to export, tag, file into a collection or pin them at once.

| Shortcut | Result |
| --- | --- |
| `Alt+Shift+M` | Save the selection without the mouse |
| `Alt+Shift+L` | Open the library |
| `mk` + `Space` | Search from the address bar |
| `/` or `Ctrl/⌘+F` | Focus search in the library |
| `Esc` | Back one layer: overlay, selection, query, filters |

The rest:

- Right-click a page → **Clip this page**; right-click an image → **Save image**.
- Settings → **Import bookmarks (HTML)**: each link becomes a page card, its innermost folder a collection, and links already in the library are skipped.
- Card → **Copy as Markdown**, or Settings → **Export card folder (ZIP)** for one `.md` per card in one archive.

The library has two views, the day-grouped timeline and the wall. Both take the same filters — collection, tag, source, all / no note / last 7 days / duplicates — and multi-select. Deleted cards sit in the trash for 30 days.

## Search

The search box, the `mk` address-bar entry and the popup all take filters next to the words:

| Filter | Matches |
| --- | --- |
| `tag:design` | Cards carrying that tag; quote it if it has a space (`tag:"content design"`) |
| `site:news.ycombinator.com` | Cards from that host or any subdomain; a site name works too (`site:"hacker news"`) |
| `is:untagged` | Cards with no tags yet |

Filters combine with each other and with text, so `tag:design 删减 site:douban.com` returns cards that carry the tag, come from douban and contain that text. A filter on its own lists newest first, and an unrecognised `is:` value is treated as ordinary text rather than emptying the results.

## Sync

Off by default. When you turn it on, Marklet keeps one bundle and a daily snapshot in a folder you choose:

```
<server>/<folder>/
├─ marklet-backup.json        # cards and collections
└─ snapshots/
   ├─ 2026-12-04.json
   └─ 2026-12-05.json         # one per day; a second sync that day overwrites
```

With Nutstore (坚果云):

1. Nutstore → Account → Security → **Add application password**. Use that, never your login password.
2. Marklet → Settings → Sync (WebDAV): server `https://dav.jianguoyun.com/dav/`, then your account and the app password.
3. Turn on **Auto sync**. Chrome asks for permission on that one host, and only at that point.
4. The folder can be changed; it defaults to `marklet`.

Known to work: Nextcloud (`https://host/remote.php/dav/files/<user>/`), Synology, Nutstore, Alist, and self-hosted WebDAV over plain `http://` on a LAN.

How it behaves:

- **One run at a time.** A Web Locks mutex makes a second trigger return `busy` instead of racing the first.
- **Conflicts queue instead of overwriting.** When both devices changed the same card or collection, you choose keep local, keep cloud or keep both.
- **Deletes stay deleted.** Tombstones carry the removal, so another device does not bring the card back.
- **A restore is reversible.** It shows added, updated, removed and unchanged counts with samples, writes a checkpoint first, and offers one undo.

It is not real-time: one JSON bundle, per-item last-write-wins, conflicts reviewed by hand. The merge rules, the lock and the failure codes are in `src/lib/sync.ts` and its tests.

## Privacy

Cards, notes, tags and collections live in IndexedDB; settings and sync state live in `chrome.storage.local`. Nothing leaves the machine unless you export a backup or turn sync on, and sync only talks to the server you configured.

- Exported backups are plain JSON. Treat them as sensitive.
- Turning sync off does not delete what is already on your server.
- The WebDAV password is AES-GCM encrypted at rest, keyed from the extension runtime id and a local salt. That keeps plaintext out of storage dumps, DevTools and backups; it does not survive someone taking the whole browser profile.
- There is no account, so there is no password to reset. If the profile is gone and you never exported or synced, the library is gone too. Export is one click.
- Report a vulnerability privately through [SECURITY.md](SECURITY.md), not in a public issue.

| Permission | Purpose |
| --- | --- |
| `storage` | Settings, sync state and history |
| `contextMenus` | Right-click actions |
| `alarms` | Scheduled sync |
| `<all_urls>` content script | Draw highlights on pages you clipped |
| Optional host permission | Your WebDAV server, requested when sync is enabled |

No analytics SDK, no remote config, no ad code.

## Development

**Requirements:** Node.js 20 or newer.

```bash
npm run build      # bundle src/, copy static/, write dist/
npm run typecheck  # tsc --noEmit, strict
npm test           # vitest: core, sync, duplicates, snapshots, packaging
npm run icons      # re-render the PNG icons from scripts/icons/*.svg (needs Chrome)
npm run verify     # typecheck + test + build; run it before every commit
```

```
src/
├─ background.ts   # MV3 service worker: context menu, commands, the single data writer
├─ content/        # Selection UI and persistent highlights
├─ popup/          # Recent clips, quick search, daily recall
├─ library/        # Library and settings pages
├─ ui/             # Shared components, theme and i18n hooks
└─ lib/            # Storage, anchoring, extraction, search, sync, snapshots, export, zip
```

Two things to know before touching the code. Content scripts never touch IndexedDB; every read and write goes through the background worker, which keeps a single writer. Highlights use the CSS Custom Highlight API instead of wrapping text in `<mark>`, so the DOM is untouched and anchor offsets stay valid.

Tests are pure logic with small fakes for `chrome.*`, so `npm test` is quick and is the first thing to run when something breaks. CI runs the same verify on every push to `main` and every pull request.

## Contributing

Ways to help:

- Report a bug or ask for a feature through the [issue templates](https://github.com/tianjinhan/marklet/issues/new/choose).
- Ask a usage question in [Discussions](https://github.com/tianjinhan/marklet/discussions).
- Send a pull request. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, then run `npm run verify`.
- New here? Start from a [`good first issue`](https://github.com/tianjinhan/marklet/labels/good%20first%20issue).

Maintained by [@tianjinhan](https://github.com/tianjinhan) and [@carrot2333](https://github.com/carrot2333).

## Roadmap

- **1.0** — Edge Add-ons and then the Chrome Web Store, with listing copy and a privacy page at a stable URL.
- **Later** — opt-in AI with your own key, a Firefox build, PDF annotation, incremental search indexing.

Not planned: accounts, a hosted sync service, telemetry, mobile apps.

## License

[MIT](LICENSE) © 2026 tianjinhan
