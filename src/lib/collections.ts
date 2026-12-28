// The collection list is only useful if it answers "how much is in here" and
// puts the fuller collections first, so counting and ordering live together.
import type { Clip, Collection } from './types';

export function countByCollection(clips: Clip[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const clip of clips) {
    if (clip.deletedAt !== undefined || !clip.collectionId) continue;
    counts.set(clip.collectionId, (counts.get(clip.collectionId) ?? 0) + 1);
  }
  return counts;
}

export type CollectionSort = 'count' | 'name';

/** Newest-first would be arbitrary here; empty collections are leftovers, not work. */
export function orderCollections(
  list: Collection[],
  counts: Map<string, number>,
  sort: CollectionSort,
): Collection[] {
  const byName = (a: Collection, b: Collection) => a.name.localeCompare(b.name, 'zh-Hans-CN');
  return [...list].sort((a, b) => (sort === 'name'
    ? byName(a, b)
    : (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || byName(a, b)));
}
