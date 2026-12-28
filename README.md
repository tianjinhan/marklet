# Marklet

**English** · [简体中文](README.zh-CN.md)

A local-first web clipper and highlighter for Chrome and Edge.

![version](https://img.shields.io/badge/version-0.9.0-2f6f4e)
![license](https://img.shields.io/badge/license-MIT-blue)
![manifest](https://img.shields.io/badge/Manifest-V3-4285F4)
[![CI](https://github.com/tianjinhan/marklet/actions/workflows/ci.yml/badge.svg)](https://github.com/tianjinhan/marklet/actions/workflows/ci.yml)

Marklet saves text, pages and images to your browser and re-applies your highlights when you revisit a page. It needs no account and collects no telemetry. Sync is optional and uses your own WebDAV server.

## Features

- Save a selection in one click, and add notes or tags later
- Persistent highlights that are restored on reload
- Full-page and image clipping
- Offline full-text search, including CJK text
- Library with timeline and card views, collections, tags and filters
- Daily recall of older cards
- Markdown and JSON export, plus GB/T 7714-2015 and APA 7 citations
- Optional WebDAV sync with conflict review, snapshots and undo
- English and Simplified Chinese UI

## Installation

Requires Chrome or Edge 116 or later. Marklet is not yet available in the Chrome Web Store or Edge Add-ons.

### From a release

1. Download `marklet-<version>.zip` from [Releases](https://github.com/tianjinhan/marklet/releases/latest).
2. Unzip it to a permanent location.
3. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
4. Click **Load unpacked** and select the unzipped folder.

### From source

Requires Node.js 20 or later.

```bash
git clone https://github.com/tianjinhan/marklet.git
cd marklet
npm install
npm run build
```

Then load `dist/` as an unpacked extension.

## Usage

| Action | Result |
| --- | --- |
| Select text, then click the quote button | Save the selection |
| `Alt+Shift+M` | Save the selection from the keyboard |
| Right-click → Clip this page | Save the page content |
| Right-click an image → Save image | Save the image with its source |
| `Alt+Shift+L` | Open the library |
| `mk` + space in the address bar | Search your cards |
| `/` or `Ctrl`/`⌘`+`F` | Focus search in the library |
| `Esc` | Close the overlay, then clear selection, query and filters |

Deleted cards stay in the trash for 30 days.

## Sync

Sync is off by default. To enable it, go to **Settings → Sync (WebDAV)**, enter your server URL, username and app password, then turn on **Auto sync**. Marklet requests access to that host only.

Compatible servers include Nextcloud (`https://host/remote.php/dav/files/<user>/`), Synology, Nutstore, Alist and self-hosted WebDAV.

Data is stored as a single JSON bundle with daily snapshots. Conflicting edits are queued for manual review, and deletions are propagated to other devices. See [docs/sync.md](docs/sync.md) for details.

## Privacy

- Your data stays in IndexedDB and `chrome.storage.local` unless you export it or enable sync.
- Exported backups are plain JSON, so treat them as sensitive.
- WebDAV credentials are encrypted at rest and excluded from exports. This does not protect against a compromised browser profile.
- Disabling sync does not delete files already on your server.

See [docs/privacy.md](docs/privacy.md). To report a vulnerability, follow [SECURITY.md](SECURITY.md).

## Permissions

| Permission | Purpose |
| --- | --- |
| `storage` | Settings, sync state and history |
| `contextMenus` | Right-click actions |
| `alarms` | Scheduled sync |
| `<all_urls>` content script | Display highlights on pages |
| Optional host permission | Access your WebDAV server |

## Limitations

- No Firefox, Safari or mobile support
- No PDF or ePub annotation
- Sync is not real-time
- Highlights may be lost if a page changes significantly (the card is kept)
- Without an export or sync, data is lost if the browser profile is removed

## Development

| Command | Description |
| --- | --- |
| `npm run build` | Build into `dist/` |
| `npm run typecheck` | Type-check with strict mode |
| `npm test` | Run the Vitest suites |
| `npm run icons` | Regenerate icons |
| `npm run verify` | Type-check, test and build |

```
src/
├─ background.ts   # Service worker and single data writer
├─ content/        # Selection UI and highlights
├─ popup/          # Recent clips, search, daily recall
├─ library/        # Library and settings
├─ ui/             # Shared components
└─ lib/            # Storage, anchoring, search, sync, export
```

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md), and run `npm run verify` before pushing.

## Roadmap

- **1.0**: Edge Add-ons and Chrome Web Store release
- **Later**: Opt-in AI features with your own API key, Firefox support, PDF annotation, incremental search indexing

See [docs/roadmap.md](docs/roadmap.md).

## License

[MIT](LICENSE) © 2026 tianjinhan
