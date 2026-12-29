import { describe, it, expect } from 'vitest';
import {
  duplicateKey, findDuplicateGroups, duplicateClipIds, mergeClipRows, previewMerge,
} from '../src/lib/duplicates';
import type { Clip } from '../src/lib/types';

function make(id: string, over: Partial<Clip> = {}): Clip {
  return {
    id,
    kind: 'text',
    quote: '同一句话',
    note: '',
    tags: [],
    source: { url: 'https://example.com/post?utm_source=x', title: 'Post' },
    createdAt: 1000,
    updatedAt: 1000,
    ...over,
  };
}

describe('duplicateKey', () => {
  it('ignores tracking params and whitespace', () => {
    const a = make('a', { quote: ' 同一句 话 ' });
    const b = make('b', {
      quote: '同一句话',
      source: { url: 'https://example.com/post', title: 'Post' },
    });
    expect(duplicateKey(a)).toBe(duplicateKey(b));
  });

  it('normalizes full-width punctuation via NFKC', () => {
    const a = make('a', { quote: 'ＡＢＣ，结束' });
    const b = make('b', { quote: 'ABC,结束' });
    expect(duplicateKey(a)).toBe(duplicateKey(b));
  });

  it('keeps different kinds apart', () => {
    const a = make('a');
    const b = make('b', { kind: 'page' });
    expect(duplicateKey(a)).not.toBe(duplicateKey(b));
  });

  it('keeps URLs with different trailing slashes apart', () => {
    const withoutSlash = make('without-slash', {
      source: { url: 'https://example.com/post', title: 'Post' },
    });
    const withSlash = make('with-slash', {
      source: { url: 'https://example.com/post/', title: 'Post' },
    });
    expect(duplicateKey(withoutSlash)).not.toBe(duplicateKey(withSlash));
    expect(findDuplicateGroups([withoutSlash, withSlash])).toEqual([]);
  });
});

describe('findDuplicateGroups', () => {
  it('groups only real duplicates and keeps oldest first', () => {
    const rows = [
      make('new', { createdAt: 3000 }),
      make('old', { createdAt: 1000 }),
      make('other', { quote: '另一句', createdAt: 2000 }),
    ];
    const groups = findDuplicateGroups(rows);
    expect(groups).toHaveLength(1);
    expect(groups[0].clips.map((c) => c.id)).toEqual(['old', 'new']);
    expect([...duplicateClipIds(groups)]).toEqual(['old', 'new']);
  });

  it('ignores tombstones', () => {
    const rows = [make('a'), make('b', { deletedAt: 5 })];
    expect(findDuplicateGroups(rows)).toEqual([]);
  });
});

describe('mergeClipRows', () => {
  it('keeps earliest time, all notes and the tag union', () => {
    const rows = [
      make('old', { createdAt: 1000, note: '第一个想法', tags: ['设计'] }),
      make('new', { createdAt: 3000, note: '第二个想法', tags: ['设计', '写作'], collectionId: 'c2' }),
    ];
    const merged = mergeClipRows(rows);
    expect(merged.id).toBe('old');
    expect(merged.createdAt).toBe(1000);
    expect(merged.note).toBe('第一个想法\n\n第二个想法');
    expect(merged.tags).toEqual(['设计', '写作']);
    expect(merged.collectionId).toBe('c2');
  });

  it('deduplicates identical notes and keeps the longer body', () => {
    const rows = [
      make('a', { note: '重复', pageContent: '短' }),
      make('b', { note: '重复', pageContent: '更长的正文' }),
    ];
    const merged = mergeClipRows(rows);
    expect(merged.note).toBe('重复');
    expect(merged.pageContent).toBe('更长的正文');
  });

  it('fills missing source fields from the other card', () => {
    const rows = [
      make('a', { source: { url: 'https://example.com/post', title: 'Post' } }),
      make('b', {
        source: {
          url: 'https://example.com/post?utm_source=x',
          pageUrl: 'https://example.com/post#part',
          canonicalUrl: 'https://example.com/post',
          title: 'Post',
          siteName: 'Example',
          author: 'Ada',
        },
      }),
    ];
    const merged = mergeClipRows(rows);
    expect(merged.source.siteName).toBe('Example');
    expect(merged.source.author).toBe('Ada');
    expect(merged.source.pageUrl).toBe('https://example.com/post#part');
  });

  it('does not mutate the input rows', () => {
    const rows = [make('a', { note: 'one' }), make('b', { note: 'two' })];
    mergeClipRows(rows);
    expect(rows[0].note).toBe('one');
    expect(rows[1].note).toBe('two');
  });

  it('preview counts notes and tags', () => {
    const rows = [make('a', { note: 'a', tags: ['x'] }), make('b', { note: 'b', tags: ['y'] })];
    const p = previewMerge(rows);
    expect(p.total).toBe(2);
    expect(p.notes).toBe(2);
    expect(p.tags).toBe(2);
  });
});