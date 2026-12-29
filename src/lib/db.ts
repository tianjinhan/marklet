import Dexie, { type Table } from 'dexie';
import type { Clip, Collection, ExportBundle, ReviewEntry, SaveClipData, Snapshot } from './types';
import { newId } from './id';
import { normalizePageUrl, normalizeUrl } from './url';
import { notifyDataChanged } from './bus';
import { duplicateKey, mergeClipRows } from './duplicates';
import { mergeTags } from './tags';

export const TRASH_RETENTION_DAYS = 30;

export class MarkletDB extends Dexie {
  clips!: Table<Clip, string>;
  reviews!: Table<ReviewEntry, string>;
  collections!: Table<Collection, string>;
  snapshots!: Table<Snapshot, string>;

  constructor() {
    super('marklet');
    this.version(1).stores({
      clips: 'id, createdAt, updatedAt, deletedAt, [source.url+deletedAt]',
      reviews: 'id, clipId, reviewedAt',
    });
    this.version(2).stores({
      clips: 'id, createdAt, updatedAt, deletedAt, collectionId, [source.url+deletedAt]',
      reviews: 'id, clipId, reviewedAt',
      collections: 'id, createdAt',
    });
    // v3: index `source.url` on its own. The compound [source.url+deletedAt]
    // never indexes active cards (IndexedDB skips records with an undefined
    // second key), so `where('source.url')` silently returned nothing and page
    // highlights / duplicate-page detection could never find their clips.
    this.version(3).stores({
      clips: 'id, createdAt, updatedAt, deletedAt, collectionId, source.url, [source.url+deletedAt]',
      reviews: 'id, clipId, reviewedAt',
      collections: 'id, createdAt',
    });
    // v4: hash-routed SPAs need the actual page address (hash included) as a
    // separate key; dedupe and citations keep using the canonical `source.url`.
    this.version(4).stores({
      clips: 'id, createdAt, updatedAt, deletedAt, collectionId, source.url, source.pageUrl, [source.url+deletedAt]',
      reviews: 'id, clipId, reviewedAt',
      collections: 'id, createdAt',
    });
    // v5: local daily snapshots and pre-restore checkpoints.
    this.version(5).stores({
      clips: 'id, createdAt, updatedAt, deletedAt, collectionId, source.url, source.pageUrl, [source.url+deletedAt]',
      reviews: 'id, clipId, reviewedAt',
      collections: 'id, createdAt',
      snapshots: 'id, createdAt, day',
    });
  }
}

export const db = new MarkletDB();

const DAY = 86_400_000;

export async function purgeOldTrash(now = Date.now()): Promise<number> {
  const cutoff = now - TRASH_RETENTION_DAYS * DAY;
  const old = await db.clips.where('deletedAt').below(cutoff).toArray();
  const ids = old.filter((c) => c.deletedAt !== undefined).map((c) => c.id);
  if (ids.length) {
    await db.transaction('rw', db.clips, db.reviews, async () => {
      await db.clips.bulkDelete(ids);
      await db.reviews.where('clipId').anyOf(ids).delete();
    });
    notifyDataChanged();
  }
  return ids.length;
}

export async function createClip(input: SaveClipData): Promise<Clip> {
  const now = Date.now();
  const canonical = normalizeUrl(input.source.canonicalUrl || input.source.url);
  const pageUrl = normalizePageUrl(input.source.pageUrl || input.source.url);
  const clip: Clip = {
    id: newId(),
    kind: input.kind ?? 'text',
    quote: input.quote,
    note: input.note ?? '',
    tags: input.tags ?? [],
    ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
    ...(input.pageContent ? { pageContent: input.pageContent } : {}),
    source: {
      ...input.source,
      url: canonical,
      pageUrl,
      ...(input.source.canonicalUrl ? { canonicalUrl: normalizeUrl(input.source.canonicalUrl) } : {}),
    },
    createdAt: now,
    updatedAt: now,
  };
  await db.clips.add(clip);
  notifyDataChanged();
  return clip;
}

export async function updateClip(
  id: string,
  patch: Partial<Pick<Clip, 'note' | 'tags' | 'quote' | 'collectionId' | 'source'>>,
): Promise<void> {
  const clip = await db.clips.get(id);
  if (!clip) return;
  const next = { ...clip, ...patch, updatedAt: Date.now() };
  if (patch.collectionId === undefined && 'collectionId' in patch) delete next.collectionId;
  if (patch.source) {
    const source = { ...clip.source, ...patch.source };
    source.url = normalizeUrl(source.url);
    if (source.pageUrl) source.pageUrl = normalizePageUrl(source.pageUrl);
    else delete source.pageUrl;
    if (source.canonicalUrl) source.canonicalUrl = normalizeUrl(source.canonicalUrl);
    else delete source.canonicalUrl;
    next.source = source;
  }
  await db.clips.put(next);
  notifyDataChanged();
}

// ---------- collections ----------

export async function listCollections(): Promise<Collection[]> {
  return (await db.collections.toArray())
    .filter((c) => c.deletedAt === undefined)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function setPinned(id: string, pinned: boolean): Promise<void> {
  const clip = await db.clips.get(id);
  if (!clip) return;
  const next: Clip = { ...clip, updatedAt: Date.now() };
  if (pinned) next.pinnedAt = Date.now();
  else delete next.pinnedAt;
  await db.clips.put(next);
  notifyDataChanged();
}

export interface BulkPatch {
  addTags?: string[];
  /** `null` clears the collection; `undefined` leaves it alone. */
  collectionId?: string | null;
  pinned?: boolean;
}

/** Apply one edit to many cards. Cards in the trash are left untouched. */
export async function bulkUpdateClips(ids: string[], patch: BulkPatch): Promise<number> {
  if (!ids.length) return 0;
  if (!patch.addTags?.length && patch.collectionId === undefined && patch.pinned === undefined) return 0;
  const now = Date.now();
  const next: Clip[] = [];
  await db.transaction('rw', db.clips, async () => {
    for (const clip of await db.clips.bulkGet(ids)) {
      if (!clip || clip.deletedAt !== undefined) continue;
      const row: Clip = { ...clip, updatedAt: now };
      if (patch.addTags?.length) row.tags = mergeTags(clip.tags, patch.addTags);
      if (patch.collectionId === null) delete row.collectionId;
      else if (patch.collectionId) row.collectionId = patch.collectionId;
      if (patch.pinned === true) row.pinnedAt = now;
      else if (patch.pinned === false) delete row.pinnedAt;
      next.push(row);
    }
    if (next.length) await db.clips.bulkPut(next);
  });
  if (!next.length) return 0;
  notifyDataChanged();
  return next.length;
}

export async function createCollection(name: string): Promise<Collection> {
  const now = Date.now();
  const c: Collection = { id: newId(), name: name.trim(), createdAt: now, updatedAt: now };
  await db.collections.add(c);
  notifyDataChanged();
  return c;
}

export async function renameCollection(id: string, name: string): Promise<void> {
  await db.collections.update(id, { name: name.trim(), updatedAt: Date.now() });
  notifyDataChanged();
}

/** Soft-delete a collection; member clips are kept but unassigned, tombstones sync. */
export async function deleteCollection(id: string): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.clips, db.collections, async () => {
    const members = await db.clips.where('collectionId').equals(id).toArray();
    for (const c of members) {
      delete c.collectionId;
      c.updatedAt = now;
      await db.clips.put(c);
    }
    await db.collections.update(id, { deletedAt: now, updatedAt: now });
  });
  notifyDataChanged();
}

export async function softDelete(id: string): Promise<void> {
  await db.clips.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
  notifyDataChanged();
}

/** One transaction for a selection, so a 30-card delete is one UI refresh. */
export async function softDeleteMany(ids: string[]): Promise<void> {
  const unique = [...new Set(ids)];
  if (!unique.length) return;
  const now = Date.now();
  await db.transaction('rw', db.clips, async () => {
    const rows = await db.clips.bulkGet(unique);
    for (const row of rows) {
      if (!row || row.deletedAt !== undefined) continue;
      await db.clips.update(row.id, { deletedAt: now, updatedAt: now });
    }
  });
  notifyDataChanged();
}

export async function restoreMany(ids: string[]): Promise<void> {
  const unique = [...new Set(ids)];
  if (!unique.length) return;
  const now = Date.now();
  await db.transaction('rw', db.clips, async () => {
    const rows = await db.clips.bulkGet(unique);
    for (const row of rows) {
      if (!row) continue;
      delete row.deletedAt;
      row.updatedAt = now;
      await db.clips.put(row);
    }
  });
  notifyDataChanged();
}

export interface MergeSnapshot {
  keeper: Clip;
  losers: Clip[];
}

/**
 * Merge a duplicate group into its oldest card. Losers are tombstoned, not
 * erased, and the original rows are returned so the toast can undo the merge
 * within its six-second window.
 */
export async function mergeClips(ids: string[], keeperId?: string): Promise<MergeSnapshot | null> {
  const unique = [...new Set(ids)];
  const rows = (await db.clips.bulkGet(unique))
    .filter((c): c is Clip => !!c && c.deletedAt === undefined);
  if (rows.length < 2) return null;
  // The merge API is only for a real duplicate group; refuse a mixed selection
  // instead of silently folding unrelated cards together.
  if (new Set(rows.map(duplicateKey)).size !== 1) return null;
  const merged = mergeClipRows(rows, keeperId);
  const keeper = rows.find((c) => c.id === merged.id);
  if (!keeper) return null;
  const losers = rows.filter((c) => c.id !== keeper.id);
  const now = Date.now();
  await db.transaction('rw', db.clips, async () => {
    await db.clips.put({ ...merged, updatedAt: now });
    for (const loser of losers) {
      await db.clips.update(loser.id, { deletedAt: now, updatedAt: now });
    }
  });
  notifyDataChanged();
  return { keeper, losers };
}

export async function undoMerge(snapshot: MergeSnapshot): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.clips, async () => {
    await db.clips.put({ ...snapshot.keeper, updatedAt: now });
    for (const loser of snapshot.losers) {
      await db.clips.put({ ...loser, updatedAt: now });
    }
  });
  notifyDataChanged();
}

/** Hard delete one card (trash only). */
export async function deleteClipForever(id: string): Promise<void> {
  await db.transaction('rw', db.clips, db.reviews, async () => {
    await db.clips.delete(id);
    await db.reviews.where('clipId').equals(id).delete();
  });
  notifyDataChanged();
}

/** Hard delete every card currently in trash. */
export async function emptyTrash(): Promise<number> {
  const ids = (await listTrash()).map((c) => c.id);
  if (ids.length) {
    await db.transaction('rw', db.clips, db.reviews, async () => {
      await db.clips.bulkDelete(ids);
      await db.reviews.where('clipId').anyOf(ids).delete();
    });
    notifyDataChanged();
  }
  return ids.length;
}

export async function restoreClip(id: string): Promise<void> {
  // Dexie cannot index undefined; use update + manual removal of the key
  const clip = await db.clips.get(id);
  if (!clip) return;
  delete clip.deletedAt;
  clip.updatedAt = Date.now();
  await db.clips.put(clip);
  notifyDataChanged();
}

export async function activeClipsByUrl(url: string): Promise<Clip[]> {
  const page = normalizePageUrl(url);
  const canonical = normalizeUrl(url);
  // New rows bind to the actual page address (hash included). Old rows only
  // have `source.url`, so they fall back to the canonical lookup.
  const byPage = await db.clips.where('source.pageUrl').equals(page).toArray();
  // Legacy rows (saved before v0.7) have no pageUrl. Only those may fall back to
  // the canonical URL; a new row with pageUrl must not leak across SPA routes.
  const byUrl = (await db.clips.where('source.url').equals(canonical).toArray())
    .filter((c) => !c.source.pageUrl);
  const seen = new Set<string>();
  return [...byPage, ...byUrl]
    .filter((c) => {
      if (c.deletedAt !== undefined || seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    })
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function listActive(): Promise<Clip[]> {
  const all = await db.clips.toArray();
  return all
    .filter((c) => c.deletedAt === undefined)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function listTrash(): Promise<Clip[]> {
  const all = await db.clips.toArray();
  return all
    .filter((c) => c.deletedAt !== undefined)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
}

/** Deterministic daily pick: same day -> same cards, shuffle button reseeds. */
export function dailyPick(clips: Clip[], count: number, seed: number): Clip[] {
  if (clips.length <= count) return [...clips];
  // xorshift-based deterministic shuffle
  let s = seed || 1;
  const rand = () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
  const shuffle = (arr: Clip[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  // A pinned card is a deliberate "keep this around", so it earns its slot
  // before the day's random draw fills the rest.
  const pinned = shuffle(clips.filter((c) => c.pinnedAt));
  if (pinned.length >= count) return pinned.slice(0, count);
  const rest = shuffle(clips.filter((c) => !c.pinnedAt));
  return [...pinned, ...rest.slice(0, count - pinned.length)];
}

export function daySeed(offset = 0): number {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() + offset * 7919;
}

export async function exportBundle(): Promise<ExportBundle> {
  const clips = await db.clips.toArray();
  const collections = await db.collections.toArray();
  return { app: 'marklet', version: 2, exportedAt: Date.now(), clips, collections };
}


/** Replace the whole knowledge base with a snapshot (used by restore). */
export async function restoreBundle(bundle: ExportBundle): Promise<void> {
  await db.transaction('rw', db.clips, db.collections, async () => {
    await db.clips.clear();
    await db.collections.clear();
    if (bundle.clips.length) await db.clips.bulkPut(bundle.clips);
    if (bundle.collections?.length) await db.collections.bulkPut(bundle.collections);
  });
  notifyDataChanged();
}

export interface ImportResult { added: number; updated: number }

/** Coerce a row from an old/hand-edited backup into a complete Clip. */
function normalizeImportedClip(c: Clip): Clip {
  return {
    ...c,
    kind: c.kind === 'image' || c.kind === 'page' ? c.kind : 'text',
    note: typeof c.note === 'string' ? c.note : '',
    tags: Array.isArray(c.tags) ? c.tags.filter((t) => typeof t === 'string' && t.trim()) : [],
    source: {
      ...c.source,
      url: normalizeUrl(c.source.url),
      ...(c.source.pageUrl ? { pageUrl: normalizePageUrl(c.source.pageUrl) } : {}),
      ...(c.source.canonicalUrl ? { canonicalUrl: normalizeUrl(c.source.canonicalUrl) } : {}),
    },
    createdAt: Number.isFinite(c.createdAt) ? c.createdAt : Date.now(),
    updatedAt: Number.isFinite(c.updatedAt) ? c.updatedAt : (c.createdAt ?? Date.now()),
  };
}

/** Merge by id with last-write-wins on updatedAt. Tombstones respected. */
export async function importBundle(bundle: ExportBundle): Promise<ImportResult> {
  let added = 0, updated = 0;
  await db.transaction('rw', db.clips, db.collections, async () => {
    for (const col of bundle.collections ?? []) {
      if (!col?.id || typeof col.name !== 'string') continue;
      const existing = await db.collections.get(col.id);
      const incomingTs = col.updatedAt ?? col.createdAt ?? 0;
      if (!existing) {
        await db.collections.put(col);
      } else if (incomingTs > (existing.updatedAt ?? existing.createdAt ?? 0)) {
        await db.collections.put({ ...col, createdAt: existing.createdAt });
      }
    }
    for (const incoming of bundle.clips) {
      if (!incoming?.id || typeof incoming.quote !== 'string' || !incoming.source?.url) continue;
      const row = normalizeImportedClip(incoming);
      const existing = await db.clips.get(row.id);
      if (!existing) {
        await db.clips.put(row);
        // tombstones sync silently; the user only counts cards they can see
        if (row.deletedAt === undefined) added++;
      } else if ((row.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
        await db.clips.put(row);
        if (row.deletedAt === undefined) updated++;
      }
    }
  });
  notifyDataChanged();
  return { added, updated };
}

export function isExportBundle(v: unknown): v is ExportBundle {
  const b = v as ExportBundle;
  return !!b && b.app === 'marklet' && (b.version === 1 || b.version === 2) && Array.isArray(b.clips);
}

export async function logReview(clipId: string): Promise<void> {
  const d = new Date();
  const day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  await db.reviews.put({ id: `${clipId}:${day}`, clipId, reviewedAt: Date.now() });
}

/** Last time each card appeared in the daily review (newest review wins). */
export async function reviewRecency(): Promise<Map<string, number>> {
  const rows = await db.reviews.toArray();
  const map = new Map<string, number>();
  for (const r of rows) {
    if (r.reviewedAt > (map.get(r.clipId) ?? 0)) map.set(r.clipId, r.reviewedAt);
  }
  return map;
}
