# Sync contract (v0.9)

This document describes how Marklet's WebDAV sync actually behaves, and which situations are refused on purpose. The product rule behind every decision: **the local copy is the primary one, the cloud is an optional exchange point, and no automation may overwrite either side without the user knowing.**

## 1. Remote layout

```
<server>/<folder>/
├─ marklet-backup.json          # main bundle: clips + collections
└─ snapshots/
   ├─ 2026-12-04.json
   └─ 2026-12-05.json           # one per day; a later sync on the same day overwrites it
```

`folder` defaults to `marklet`. The bundle contains only `app / version / exportedAt / clips / collections` — **no** settings, sync state, password or snapshot index.

## 2. Merge rules

- Cards and collections are keyed by `id`; `updatedAt` decides the winner (last write wins per item).
- Deletion is soft: a `deletedAt` tombstone is written instead of removing the row. Tombstones take part in the merge, so a delete on one device is not resurrected by the other.
- Card and collection tombstones older than 30 days are pruned before each sync. Once pruned, neither side remembers the record any more.
- If the merged result is identical to the remote bundle, the upload is skipped; only the local snapshot and sync history are updated.

## 3. Sync lock

- Lock name: Web Locks `marklet-sync`, acquired with `ifAvailable`.
- The first context to acquire it runs; every other trigger returns `SyncError('busy')` immediately — no queueing, no duplicate pull or push.
- The lock is released automatically when the service worker dies.
- In test environments without Web Locks there is a same-context `running` boolean as a fallback. That fallback is **not** cross-context.
- A `busy` result is not written to sync history, so one impatient click does not produce a wall of "failed" rows. Network, auth and parse failures are recorded.

## 4. Credentials

- The app password typed in settings is encrypted with WebCrypto AES-GCM 256 and written to `marklet_sync_password`; the salt lives in `marklet_secret_salt`.
- The key is derived with PBKDF2-SHA-256 (100,000 iterations) from the extension runtime id plus a random salt.
- A legacy plaintext `marklet_settings.sync.password` is migrated on the first `getSettings()`: ciphertext is written first, then the field is removed from the settings object and written back.
- `setSettings()` always strips a plaintext password; `onSettingsChanged()` decrypts asynchronously before calling back.
- This is **encryption at rest**: it keeps the password out of storage dumps, DevTools and backups. It is not a vault against a compromised browser profile — code in the extension context can still decrypt it. Resisting local attackers needs a user passphrase or the OS keychain, which is deferred.

## 5. Sync history

- Storage key `marklet_sync_history`, max 20 entries, newest first.
- Each entry carries `at / ok / error / errorDetail / added / updated / total / pushed / conflicts / snapshotId / snapshotError / durationMs`.
- Successes and failures are both recorded; `conflicts` counts newly queued card plus collection conflicts.
- The settings page renders history read-only; there is no "clear" button, deliberately.

## 6. Snapshots, restore and undo

- Local snapshots live in the IndexedDB `snapshots` table; `SNAPSHOT_LIMIT = 20`, oldest evicted by `createdAt`.
- The daily snapshot id is fixed at `daily-YYYY-MM-DD`, so several syncs in one day update one row. Checkpoint ids are `checkpoint-<ts>-<rand>`.
- Every successful sync creates or updates the day's snapshot and tries to upload it to `snapshots/YYYY-MM-DD.json`. **An upload failure only records `snapshotError`; it never fails the data sync.**
- Restore shows a diff first: cards added / updated / removed / unchanged, active and tombstone counts, collections added / changed / removed, plus up to six samples. Nothing is written until you confirm.
- Restore order: save current data as a checkpoint, then replace `clips` and `collections` wholesale with the snapshot, then write `marklet_last_restore = { checkpointId, snapshotId, at }`.
- Undo is available only for the most recent restore: roll back from the checkpoint and clear `marklet_last_restore`.
- Restore reads **local IndexedDB only**. The snapshot list does not read WebDAV; remote snapshots exist for off-site backup, and there is no "restore from the cloud" entry point.

## 7. Conflicts

### Card conflicts

- Detection: `remote.updatedAt > lastSyncAt && local.updatedAt > lastSyncAt` and the content fingerprints differ.
- The local version is kept; the remote version is queued in `marklet_sync_conflicts` (max 50, deduplicated by clipId, newest kept).
- Settings offers *keep local* / *keep cloud* / *keep both*; resolving raises `updatedAt` and triggers a sync.

### Collection conflicts

- Detection looks only at user-editable content: `name + deletedAt`. `createdAt` does not participate.
- Queued in `marklet_sync_collection_conflicts`, separate from card conflicts, max 50.
- v0.9 offers *keep local* / *keep cloud* only — no "keep both". A collection cannot be duplicated without breaking card membership.
- Resolving writes the chosen version back locally with `updatedAt = Date.now()`, removes the queue entry and syncs.

## 8. Failure semantics

| Failure point | Result |
| --- | --- |
| Incomplete configuration | `SyncError('config')`, not written to history |
| Host permission not granted | `SyncError('permission')`, written as a failure |
| Network / 401 / 404 / parse error | `SyncError('network' / 'http' / 'parse')`, written as a failure |
| Lock already held | `SyncError('busy')`, not written to history |
| Snapshot upload failed | Data sync still succeeds; `snapshotError` recorded in state and history |
| Local snapshot creation failed | Data sync still succeeds; `snapshotError` recorded in state and history |

## 9. Non-goals

- No account system, no Marklet relay server, no end-to-end-encrypted sync.
- No remote snapshot browser and no restore-from-cloud.
- No "keep both" for collections.
- No user-passphrase vault; current encryption only solves plaintext at rest.

## 10. WebDAV compatibility matrix

What `src/lib/sync.ts` sends on the wire:

- **Auth**: HTTP Basic (`Authorization: Basic <base64(user:pass)>`, UTF-8 encoded).
- **URL & paths**: Accepts `http://` and `https://` (missing scheme defaults to `https://`), strips trailing slashes, percent-encodes each folder segment with `encodeURIComponent`, and rejects `.` / `..`.
- **Folder check/create**: Sends `PROPFIND` with `Depth: 0` per segment (expects `200`, `207`, or `404`); on `404`, sends `MKCOL` (expects `200`, `201`, `204`, or `405`).
- **Read / write**: `GET` on `<base>/<folder>/marklet-backup.json` (`404` or empty body means no remote bundle yet); single non-chunked `PUT` with `Content-Type: application/json; charset=utf-8` (expects `200`, `201`, or `204`). No ETag/`If-Match` locking or chunked upload.
- **TLS**: Requests go through `fetch()` in the extension service worker; untrusted self-signed certificates fail with `SyncError('network')` unless trusted by the OS/browser.

No live servers were available when this table was added, so every row below is marked **not tested** rather than guessed. When reporting a real test, update the row with the exact server version, result (`yes` / `partial` / `no`), and observed quirks (and link an issue or note for any `partial` row).

| Server | Version tested | Works | Quirks & notes |
| --- | --- | --- | --- |
| Nextcloud | Not tested | Not tested | URL format is typically `https://host/remote.php/dav/files/<user>/`; use an app password when 2FA is enabled. Needs live check for `PROPFIND` `Depth: 0`, `MKCOL`, and `PUT` status codes. |
| 坚果云 / Nutstore | Not tested | Not tested | Requires an app password created under Account → Security instead of your login password. Needs live check for rate limits, `PROPFIND` `Depth: 0`, and nested `MKCOL` creation. |
| Synology WebDAV Server | Not tested | Not tested | Needs live check for custom HTTP/HTTPS ports, path prefix handling, and `MKCOL` behavior. Self-signed DSM certificates must be trusted by the OS/browser or `fetch()` fails as `network`. |
| `rclone serve webdav` | Not tested | Not tested | `rclone` was not installed when this table was added. Needs live check against `PROPFIND` `Depth: 0`, `MKCOL` (including `405` on existing dir), `GET` on missing file (`404`), and `PUT`. |
