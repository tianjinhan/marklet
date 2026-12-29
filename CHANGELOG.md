# Changelog

All notable changes to Marklet. Versions follow the extension's own numbering; pre-1.0 releases may break storage compatibility only through the migrations described here.

## 0.9.3 — 2026-12-29

### Added

- **A drawn install figure.** The installation section of both readmes opens with three hand-drawn cards, one per step. `scripts/install-figure.mjs` renders them from the extension's own stylesheet; `COPY` at the top of that file holds both languages, so a change to the steps belongs there as well as in the readme.
- **Marks on the welcome steps.** The three steps carry hand-drawn marks from `static/icons/koboyo` — a pointer, a sticky note and an index card — with the step number underneath. They are masked through `currentColor`, so they follow the text colour instead of carrying a colour of their own.

### Changed

- **New icon.** The extension icon is now a drawn sticky-note character rather than two abstract strokes. Two drawings ship instead of one scaled picture, because the face that reads at 128 px collapses at 16: `marklet.svg` for 32, 48 and 128, `marklet-micro.svg` for 16. The card sits inside the amber field with a slightly irregular edge, the highlighter stroke narrows like a brush, and the whole drawing leans two degrees. `npm run icons` re-renders all four sizes through local Chrome.

### Fixed

- **Trailing slashes survive normalisation.** `normalizeUrl` stripped the trailing slash from every path, so `example.com/docs/` and `example.com/docs` collapsed into one key even where they serve different pages. Only the root path is collapsed now, and opaque origins are returned unchanged.

## 0.9.2 — 2026-12-28

### Added

- **Pinning.** A card can be pinned from its action row. Pinned cards form the first group of the workbench timeline, come first in the wall, and take the daily recall's slots before the random draw fills the rest. The pin travels with the card through export, import and sync.
- **Collections are manageable.** The settings list reports how many live cards each collection holds, sorts by card count or by name (fuller first by default, since an empty collection is a leftover), and offers a View button that jumps straight into that collection's filter. The delete prompt names the collection and says how many cards will stay in the library.
- **Body hits open at the match.** When a search term matches a page clip's stored article, the card shows the sentence around the first hit, how many times the term appears, and a link that opens the page scrolled to that sentence. The link carries the words on either side of the match, because a Text Fragment made of the match alone often lands on an earlier, similar sentence. The excerpt logic moved to `src/lib/snippet.ts` so it is testable without React.
- **Bulk edits on a selection.** A selection can now be tagged, moved into a collection (or cleared out of one) and pinned in a single action, next to the existing export, merge and delete. Tag handling moved into `src/lib/tags.ts`, so the card editor and the bulk action share one rule: split on commas, semicolons and spaces, keep the first spelling, cap at eight.
- **Bookmark folders become collections.** Importing a bookmark file now files each link into a collection named after its innermost folder, reusing a collection that already carries that name, instead of writing the folder as a tag.

## 0.9.1 — 2026-12-28

### Added

- **Per-card Markdown export.** Selecting one card in the library and exporting Markdown now writes a single file with YAML front matter — `title`, `url`, `page`, `site`, `author`, `published`, `clipped`, `kind`, `image`, `tags` — instead of folding it into the dated digest. Fields that are unknown are omitted rather than written empty, tags become a block list, and values are escaped so the front matter stays valid YAML. Several selected cards still export as one digest.
- **Card folder export.** Settings → *Export card folder (ZIP)* writes every active card as its own `.md` (same front matter as the single-card export) inside one archive. The ZIP writer is ~120 lines in `src/lib/zip.ts`, stored entries, no dependency; names carry the UTF-8 flag, which Finder, Windows Explorer and Python's `zipfile` read correctly (Info-ZIP's `unzip` 6.0, still shipped on macOS, ignores the flag and may show mojibake while extracting).
- **Bookmark import.** Settings → *Import bookmarks (HTML)* reads the Netscape file every browser exports: each link becomes a page card, the innermost folder becomes its tag, tracking parameters are stripped, and links already in the library are skipped. A card with no quote now shows the page title instead of an empty quote block, which is what these cards look like.
- **Search filters.** `tag:`, `site:` and `is:untagged` in the search box, the `mk` entry and the popup, combinable with text and with each other; a filter alone lists newest first, a quoted value may contain spaces, and an unrecognised `is:` value falls back to plain text.
- **Copy as Markdown.** The copy button on a card writes the same text as the single-card export, so a paste into an editor keeps the front matter, the tags and the source link.
- **`docs/anchoring.md`** — how a quote is stored and found again: the text map, the three capture candidates, the context scoring, the constants, and the cases where recovery legitimately fails.

### Changed

- `clipToMarkdown`, `clipFrontmatter` and `markdownFilenameFor` live in `src/lib/export.ts`; filenames strip characters a vault cannot accept.

## 0.9.0 — 2026-12-05

This release covers the security boundaries, explainability and recoverability of sync. No new capture surface was added.

### Added

- **App password encryption** — the WebDAV password is encrypted with WebCrypto AES-GCM 256 before it reaches `chrome.storage.local`; the key is derived with PBKDF2-SHA-256 (100,000 iterations) and the salt is stored separately. A legacy plaintext password is migrated on the first settings read and removed from `marklet_settings`.
- **Cross-context sync lock** — Web Locks `marklet-sync` with `ifAvailable`; concurrent triggers run one at a time and the rest return `busy` instead of double-pulling or double-pushing.
- **Sync history** — the last 20 attempts, successes and failures alike: added/updated/total, whether the bundle was pushed, conflict count, duration, daily snapshot id and snapshot upload error.
- **Daily snapshots and restore** — snapshots in local IndexedDB, deduplicated per day (`daily-YYYY-MM-DD`), max 20; each successful sync uploads `<folder>/snapshots/YYYY-MM-DD.json`.
- **Restore preview** — before writing, show cards added/updated/removed/unchanged, active and tombstone counts, collections added/changed/removed, and up to six samples.
- **Checkpoint and one-step undo** — current data is checkpointed before a restore, and a toast offers a single "undo restore".
- **Collection conflicts** — renamed or deleted collections queue separately from card conflicts; the settings page compares both sides and lets you keep one. Queue capped at 50.
- **Tombstone pruning covers collections** — card and collection tombstones older than 30 days are pruned together, so a record cleared from trash is not pulled back from the remote.
- **Sync detail in settings** — last result, counts, duration, daily snapshot state, snapshot-upload failure, and the undoable restore row.

### Changed

- `SyncResult` gains `snapshotId` and `durationMs`; `conflicts` now counts card plus collection conflicts.
- `SyncStatus` gains `lastSnapshotAt`, `lastSnapshotError`, `lastDurationMs`, `lastHistoryId`.
- Dexie upgraded to v5 with a new `snapshots` table; `restoreBundle` replaces clips and collections inside one transaction.
- Backup export still contains only `clips` and `collections` — no settings, no password, no sync state.
- Version unified to 0.9.0 across `manifest.json`, `package.json` and `package-lock.json`.

### Security note

This layer solves "the password appears in plaintext in a storage export, DevTools or a backup". It is not a vault against a compromised browser profile: the key material comes from the extension runtime id plus a local salt, so any code executing in the extension context can still decrypt. Resisting local attackers needs a user passphrase or the OS keychain, which is deferred to a later release.

### Verified

- `npm run typecheck` passes; `npm test` green at 81 tests (core 38 + sync 28 + duplicates 10 + snapshots 5); `npm run build` passes.
- Headless Chrome 158 with two independent profiles (A/B) against one WebDAV server:
  - After the plaintext migration, `marklet_settings.sync` has no `password`, while `marklet_sync_password` and `marklet_secret_salt` exist.
  - A/B sync two cards; a collection rename conflict is queued and both "keep local" and "keep cloud" dismiss it.
  - Restore preview shows `+0 ~0 -1`; confirming takes the library from 3 cards back to 2, a checkpoint is written, and undo returns it to 3.
  - Six concurrent `sync-now` calls: one succeeds, five return `busy`, and history gains exactly one row.
  - The export `marklet-backup-2026-12-05.json` contains no `password` or app password — only `app/version/exportedAt/clips/collections`.
- The remote ends up with `marklet-backup.json` and `snapshots/2026-12-05.json`.

## 0.8.0 — 2026-12-05

The card list becomes something that can be organised, batch-processed, deduplicated and traced. Capture is untouched; the attention moves to what happens after saving.

### Added

- **Timeline** — the workbench groups by day by default, with "Today / Yesterday / date" headings and exact times in card metadata.
- **Filter presets** — All / No note / Last 7 days / Duplicates, stacking on top of collection, tag and source filters instead of replacing them.
- **Search shortcuts** — `/` or `Ctrl/Cmd+F` focuses search; `Esc` backs out layer by layer: overlay, then selection, then query, then filters.
- **Selection mode** — click cards to select, select all current results, bulk export as Markdown or JSON, bulk delete; expansion and editing are hidden while selecting to prevent misclicks.
- **Duplicate detection** — keyed on `kind + normalizeUrl(canonicalUrl || url) + NFKC(quote) + collapsed whitespace + lowercase`, so whole-page and sentence cards never merge just because they share a title.
- **Lossless merge** — keeps the earliest `createdAt`, unions all distinct notes and tags, takes the primary card's collection (or the first secondary card that has one), fills source fields primary-first; the secondary card is trashed via `deletedAt`, never hard-deleted.
- **Undoable merge** — primary and secondary snapshots are held for a 6-second toast that restores the whole group.
- **Full-card edit** — quote, note, tags, collection, source title/URL/site; URLs validated with `new URL()`, and the save button stays disabled when nothing changed, so `updatedAt` never lies.
- **Stats** — total cards, cards with notes, note ratio, added today, duplicate groups. Display only: no streaks, no scores.
- **Today's revisit** — one card older than seven days, deterministic per day, skippable, scrolls to the original card.
- **Empty, skeleton and error states** — three skeleton cards on first load, retry on failure, "clear filters" on an empty result set, and sample cards plus a guide on a genuinely empty library.

### Changed

- `updateClip` patches accept `source`, and `url / pageUrl / canonicalUrl` are normalised before writing.
- `ClipMeta` shows date and time; `dateHeading` handles "today/yesterday" in both languages.
- Bulk delete is one transaction and one broadcast — 30 cards no longer trigger 30 refreshes.
- Workbench filters, presets and stats align to a 760 px content column with the cards.
- Version unified to 0.8.0.

### Verified

- 70 unit tests green, including 10 new ones for duplicate keys, grouping, merge and preview.
- Headless Chrome: one duplicate group found among 3 cards → merge leaves 2, the DB keeps the union of notes and tags on the primary card and a tombstone for the secondary → undo restores 3.
- Select 3 cards → delete to trash → undo restores; full-card edit changes quote and title and the save button goes from disabled to enabled; `/` focuses search, typing "编辑" matches 1 card, `Esc` clears it.
- Performance (headless Chrome, 1200×900): 1,000 cards first paint 149 ms; search over 10,000 cards 138 ms. Targets of 300 ms first paint and 250 ms search are met, so no worker was introduced.

### Known limitations

- The search index is still rebuilt wholesale from `clips`; usable at 10k, but incremental `upsert/remove` is deferred.
- Search results cap at 500 rows (as in 0.7); beyond that, results do not participate in selection or bulk export.
- The merge-undo snapshot lives in page memory only — after a refresh you restore card by card from the trash.
- Today's revisit uses a seven-day window and a date seed; the workbench still ignores review intervals from `reviews` (the popup does read them).
- The "PDF / OCR, encrypted sync, snapshot restore, AI" items promised in the docs are explicitly out of scope for this version.

## 0.7.0 — 2026-12-05

The capture chain moves from "open a form, then save" to "save first, decide later whether to write anything". Three problems drove this release: friction at save time, broken source links, and SPA routes bleeding into each other.

### Added

- **One-click save** — clicking the floating quote after selecting text files the card immediately; only a failed save asks for a retry, and the note box never blocks it again.
- **In-page save toast** — offers note, tags, undo and open-library; `Enter` submits, `Shift+Enter` adds a line, `Esc` dismisses.
- **Adaptive note prompt** — after three consecutive dismissals with an empty note the input collapses; writing once resets the count. Scrolling on, a newer save, and undo do not count.
- **Undo after saving** — the toast's undo trashes the card and clears the page highlight immediately.
- **Richer source metadata** — canonical / `og:url` / `twitter:url`, JSON-LD (including `@graph`), site-suffix stripping from titles, site-name inference; author and published time are kept.
- **Real page URL separated from canonical URL** — `ClipSource` gains `pageUrl` (hash preserved, used for highlight binding) and `canonicalUrl` (tracking and hash stripped, used for dedupe and citations).
- **Better Text Fragments** — a plain `#/route` hash is preserved, an existing `:~:text=` is replaced rather than stacked, and prefix/suffix disambiguates repeated sentences.

### Fixed

- **SPA hash routes bleeding across views** — `#/a` and `#/b` in one document used to share cards and highlights; new cards bind by `source.pageUrl`, and only old cards fall back to `source.url`.
- **Source links losing their anchor** — `textFragmentUrl` no longer splits on `#`, so pages with `#section` or `#/route` return correctly.
- **Duplicate cards from tracking parameters** — `source.url` is normalised without tracking, so the same page with `utm_*` or `fbclid` no longer creates a second card.
- **Double-save race** — a `captureSaving` lock stops a fast double-click from creating two cards.
- **Toast listener accumulation** — repeated saves no longer stack `mouseenter/mouseleave` handlers, and an old timer cannot close a new toast.

### Changed

- The floating button, context menu and `Alt+Shift+M` all use instant save; image and whole-page clips keep their own panels.
- Highlight hints, source links in the library, and Markdown export links all prefer `pageUrl`.
- Database upgraded to v4 with a `source.pageUrl` index; existing databases upgrade in place, with no migration or rewrite of old cards.
- Version unified to 0.7.0.

### Verified

- 60 unit tests green, including new cases for hash routes, Text Fragment replacement and prefix/suffix.
- Headless Chrome: one-click save from the floating button; a note from the toast lands in the DB; a repeat save on the same page is blocked; `#/a` and `#/b` each keep their own highlights; highlights restore after a reload.
- Whole-page clipping regression: sentences wrapped in a highlight survive, author and published time are kept, a second whole-page clip of the same page is still blocked.
- Library regression: delete makes the highlight disappear; undo restores it; two tabs stay in sync.

### Known limitations

- Cards saved before 0.7 have no `pageUrl` and may fall back to the canonical URL on hash-routed pages, sharing one set of highlights; new cards are unaffected.
- Collection rename and delete still bypass the sync conflict queue.
- The full-text index is still built wholesale and searched linearly; incremental indexing arrives in 0.8.

## 0.6.0 — 2026-12-05

A post-audit pass. Nothing flashy — mostly repairing things that looked present and were not actually in effect.

### Fixed

- **On-page highlights and whole-page duplicate detection silently dead (critical).** `activeClipsByUrl` queried `source.url`, but the database only had a `[source.url+deletedAt]` compound index, and IndexedDB builds no compound entry when `deletedAt` is `undefined` — so the query always returned an empty array. That single bug caused both "highlights do not come back after a reload" and "the same page can be clipped repeatedly". A v3 standalone index fixes it, and old databases upgrade with a backfill.
- **Whole-page clipping swallowed highlighted sentences.** `blockText` called `remove()` on `[data-marklet]` nodes, deleting the very sentences a highlight wrapped. Text inside `<mark>` is now preserved; only genuine host and style nodes are removed.
- **Highlights lingered after a card was deleted.** `renderHighlights` returned early when `clips.length === 0`, leaving the last highlight painted; the registry is now cleared first.
- **MutationObserver rebuilt the whole page.** The "is this my own mutation" check compared `getRootNode().isEqualNode(shadow)`, which is false for any page node, so dynamic pages rebuilt the text map every 800 ms — typing in a `contenteditable` included. The host and editable regions are now ignored properly, the debounce moved to 1200 ms, and background tabs skip repaints.
- **Cross-page edits did not propagate.** Deleting, restoring or re-noting a card left open pages stale. A data-change broadcast (`BroadcastChannel` plus a revision number in `chrome.storage.local`) now refreshes content scripts, the library and the popup immediately.
- **Trash tombstones resurrected in a loop.** The local 30-day purge hard-deleted cards while the remote bundle kept their tombstones forever, so the next sync pulled them back. Expired tombstones are pruned before syncing, and both sides converge.
- **Search stalled when a query hit a whole-page body.** Each matching card expanded 100k characters of body text for rendering. Matching now shows a context snippet and expands on demand, with a 200-hit cap per text.
- **Toast timer race.** Consecutive toasts let an earlier timer clear the newer one; a single cancellable timer replaces them.

### Added

- **Undoable delete** — a trashed card offers a 6-second undo that restores it directly.
- **Popup search handoff** — search results end with "view all in library", which opens the library with the query carried over.
- **Daily recall reads review history** — it no longer duplicates "recent clips" and prefers cards not recalled in the last three days.
- **More complete citation metadata** — text and image clips also record page author and published time, so APA and GB/T 7714 entries have authors beyond whole-page clips.
- **Cross-tab consistency** — permanent delete and empty-trash broadcast, so other open libraries update.

### Changed

- The library drops fixed 5-second polling for "write broadcast + 60-second fallback + refresh on focus", so a large library no longer rebuilds its search index twice a minute.
- `manifest` now sets `minimum_chrome_version: 116`, and the no-longer-needed `<mark>` highlight fallback was removed to stop wrapper nodes polluting anchor offsets.
- Version unified to 0.6.0.

### Verified

- 55 unit tests green, including two new anchor context-preference cases and two tombstone-pruning cases.
- Headless Chrome end-to-end: a v0.5.0 database upgrades in place and old cards are still retrievable by URL; saving text and reloading restores the highlight; deleting in the library removes the page highlight immediately; undo brings it back.
- Two library tabs: A deletes, B shrinks within a second, and undo restores on both.

### Known limitations

- SPA hash routes are still archived by hash-stripped URL, so different views of one document share cards and anchors. A real fix needs a route dimension on `source.url` plus a data migration.
- Collection rename and delete still skip the sync conflict queue; concurrent edits across devices fall back to silent LWW.
- The full-text index covers only the first 30k characters of a page body; the rest still matches by substring but does not contribute to token scoring.

## 0.5.0 — 2026-12-05

First-run guidance: from "installed, now what" to three steps.

### Added

- **Welcome page** — opens automatically on first install (only when `reason === 'install'`, never on update); three steps "select → write a line → return to the library", plus shortcuts, pin-to-toolbar, local-first and optional-sync notes.
- **Sample data** — one click loads three sample cards into a "Getting started" collection; clicking again reuses the collection instead of stacking duplicates.
- **Empty library states** — "load three sample cards" and "usage guide" so an empty library still has a next step.
- **Settings footer guide link** — reopens the welcome page at any time; follows theme and language (English/Chinese).
- A new `welcome` build entry and `welcome.html`.

### Changed

- Version unified to 0.5.0.

### Verified

- Fresh install in a clean profile opens the welcome page; loading samples writes 3 cards and 1 collection to IndexedDB, all visible in the library.
- 51 unit tests stay green; typecheck and build pass.

## 0.4.0 — 2026-12-05

Reviewable sync conflicts: two devices editing the same card no longer overwrite each other silently.

### Added

- **Conflict detection** — on pull, if both sides changed the same card after the last successful sync and the content differs, it is a conflict. Delete and modify are compared in the same frame (locally deleted / remotely modified).
- **Conflict queue** — the remote version and the local snapshot go to `marklet_sync_conflicts` in `chrome.storage.local`, deduplicated by `clipId`, newest kept, max 50. Neither side is discarded before you decide.
- **Three resolutions** — keep local, keep cloud, or keep both (the other side is copied into a new card). Resolving raises `updatedAt` and syncs immediately.
- Settings shows a conflict banner ("N pending → review") and a comparison overlay with title, quote, both notes, and deletion state.

### Changed

- `SyncResult` gains a `conflicts` count, surfaced in the completion message.
- Version unified to 0.4.0.

### Verified

- Three end-to-end rounds against a local mock WebDAV with two independent Chrome profiles: concurrent note edits → B detects one conflict → keep local converges on A; a second conflict → keep both leaves two cards on each side; a third → keep cloud returns both sides to the remote version with an empty queue.
- 51 unit tests, including six new ones for conflict detection and fingerprints.

## 0.3.0 — 2026-12-05

The largest remaining P1 item: WebDAV sync.

### Added

- **WebDAV sync** — server URL, account, app password, remote folder, 5–60 minute interval; manual "sync now"; sync state and error codes (auth / permission / network / format / http / config / busy) visible in settings.
- **Per-item LWW merge** — when both sides changed a card, the newer `updatedAt` wins; identical timestamps keep local to avoid flapping.
- **Tombstone sync** — deleted cards and collections travel with `deletedAt`, so the other device does not resurrect them; a local restore raises `updatedAt` and legitimately brings them back.
- **Collection tombstones** — deleting a collection is a soft delete (cards simply lose membership), and renames record `updatedAt` so concurrent renames have a winner.
- **Scheduled sync** — a single `chrome.alarms` alarm, rebuilt when settings change, restored after a browser restart, and mutually exclusive while a sync is running.
- **Least privilege** — `optional_host_permissions`; on first enable, only the configured server's origin is requested, never all-site access.
- Remote folders are created level by level with `PROPFIND`/`MKCOL` (405 counts as success), and the upload is skipped when content is unchanged.

### Changed

- "Added / updated" counts only user-visible cards; tombstones merge silently, so "3 new" no longer means two visible cards.
- `Settings` gains a nested `sync` object, deep-merged with defaults on read so upgrades never drop fields.
- Version unified to 0.3.0; the manifest gains the `alarms` permission.

### Verified

- Local mock WebDAV with two independent Chrome profiles: A pushes 3 rows including one tombstone → B shows 2 cards → B deletes one and renames a collection → A syncs and ends with 1 card, 2 in trash, and B's collection name. A 401 correctly reports auth and keeps the last success time.
- 45 unit tests, including 14 new ones for merge, URL handling and permission patterns.

## 0.2.0 — 2026-12-05

The first P1 batch: collections, whole-page clips, image clips, citation export, omnibox search.

### Added

- **Collections** — create, rename, delete; assign cards from the card menu, or create a collection inline; deleting a collection only removes membership. New collection filter, including "not in any collection".
- **Whole-page clips** — right-click "clip this page" extracts the body with a lightweight readability score and stores it as a `kind: 'page'` card; expandable, full-text searchable (auto-expanding on a hit), included in Markdown export (up to 20k characters), with `author` and `publishedAt`.
- **Image clips** — right-click an image to save a `kind: 'image'` card with alt text and the original image URL.
- **Citation export** — GB/T 7714-2015 and APA 7, deduplicated by source URL, with today's date as the access date.
- **Omnibox** — type `mk` plus space to search cards; Enter opens the library, a suggestion opens the source.
- Backup format upgraded to v2 (includes collections), still importing v1 bundles.

### Fixed

- `captureAnchor` now handles selections across nodes: whole-paragraph match first, then a fallback to the start text node, then a 60-character proximity match.
- The save panel binds keyboard handlers by replacement, so repeated opens no longer stack `Esc` / `⌘↵`.
- Clipping the same page twice now says "this page is already clipped" instead of creating a duplicate card.
- Short articles (under 200 characters of body) are no longer misjudged as unreadable, with a paragraph-density fallback.
- Extracted bodies drop the leading `<h1>` that duplicates the card title.
- Page and image cards no longer append a Text Fragment to their source link: pages open directly, images open the original file.
- The omnibox index invalidates after every write, so deleted or stale content is never suggested.

### Changed

- Body text now carries weight in the search index (1.5× IDF, below quotes at 3× and notes at 2.5×), so whole-page clips match on their content.
- Version unified to 0.2.0.

## 0.1.0 — 2026-12-05

First loadable version: three capture paths (selection, context menu, keyboard), persistent highlights, notes, tokenised search, tag and source filters, workbench and card wall, daily recall, JSON backup and Markdown export, English and Chinese UI.
