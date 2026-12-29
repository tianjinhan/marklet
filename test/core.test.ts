import { describe, it, expect } from 'vitest';
import { tokenize, SearchIndex, parseQuery } from '../src/lib/search';
import { normalizePageUrl, normalizeUrl, textFragmentUrl, siteNameOf } from '../src/lib/url';
import { clipToMarkdown, clipsToMarkdown, clipsToMarkdownFiles, markdownFilenameFor, parseBundle } from '../src/lib/export';
import { createZip } from '../src/lib/zip';
import { resolveAnchor } from '../src/lib/anchor';
import { dailyPick } from '../src/lib/db';
import { parseBookmarksHtml, bookmarkToClip } from '../src/lib/bookmarks';
import { mergeTags, parseTagInput, MAX_TAGS } from '../src/lib/tags';
import { hitSnippetInfo } from '../src/lib/snippet';
import { countByCollection, orderCollections } from '../src/lib/collections';
import { citeClip, clipsToCitations } from '../src/lib/cite';
import type { Clip, Collection } from '../src/lib/types';

function clip(id: string, quote: string, note = '', tags: string[] = []): Clip {
  return {
    id, kind: 'text', quote, note, tags,
    source: { url: 'https://example.com/a', title: 'Example' },
    createdAt: 1000 + Number(id.replace(/\D/g, '') || 0), updatedAt: 1000,
  };
}

describe('tokenize', () => {
  it('splits latin words lowercase', () => {
    expect(tokenize('Hello World')).toEqual(['hello', 'world']);
  });
  it('makes CJK bigrams', () => {
    expect(tokenize('阅读理解')).toEqual(['阅读', '读理', '理解']);
  });
  it('single CJK char kept', () => {
    expect(tokenize('读')).toEqual(['读']);
  });
  it('mixed text', () => {
    const t = tokenize('AI 时代');
    expect(t).toContain('ai');
    expect(t).toContain('时代');
  });
});

describe('SearchIndex', () => {
  const clips = [
    clip('1', '完美不是再没有什么可以加，而是再没有什么可以去掉。', '适用于代码与文章'),
    clip('2', 'Make something people want.', '留存才是被爱的证据', ['startup']),
    clip('3', '慢下来不是为了少做事', ''),
  ];
  it('finds CJK quote by bigram query', () => {
    const ix = new SearchIndex();
    ix.build(clips);
    const hits = ix.search('完美');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].clip.id).toBe('1');
  });
  it('finds note text', () => {
    const ix = new SearchIndex();
    ix.build(clips);
    const hits = ix.search('留存');
    expect(hits[0].clip.id).toBe('2');
  });
  it('finds by tag', () => {
    const ix = new SearchIndex();
    ix.build(clips);
    expect(ix.search('startup')[0].clip.id).toBe('2');
  });
  it('empty query returns nothing', () => {
    const ix = new SearchIndex();
    ix.build(clips);
    expect(ix.search('  ')).toEqual([]);
  });
  it('no match returns empty', () => {
    const ix = new SearchIndex();
    ix.build(clips);
    expect(ix.search('zzzz不存在')).toEqual([]);
  });
});

describe('parseBookmarksHtml', () => {
  const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="1700000000" PERSONAL_TOOLBAR_FOLDER="true">书签栏</H3>
    <DL><p>
        <DT><H3 ADD_DATE="1700000000">设计</H3>
        <DL><p>
            <DT><A HREF="https://example.com/a?utm_source=feed&amp;utm_medium=rss" ADD_DATE="1700000000">A &amp; B</A>
            <DT><A HREF="https://example.com/a">Same link twice</A>
            <DT><A HREF="javascript:void(0)">Bookmarklet</A>
            <DT><H3>工具</H3>
            <DL><p>
                <DT><A HREF=\'https://tools.example.com/x\' ICON="data:image/png;base64,AAA">工具 &lt;beta&gt;</A>
            </DL><p>
        </DL><p>
        <DT><A HREF="https://news.example.com/">No folder</A>
    </DL><p>
</DL><p>`;

  it('reads every http link, in order, without the tracking parameters', () => {
    const got = parseBookmarksHtml(html);
    expect(got.map((b) => b.url)).toEqual([
      'https://example.com/a',
      'https://tools.example.com/x',
      'https://news.example.com',
    ]);
  });

  it('decodes entities in titles and drops inline markup', () => {
    const got = parseBookmarksHtml(html);
    expect(got[0].title).toBe('A & B');
    expect(got[1].title).toBe('工具 <beta>');
  });

  it('uses the innermost folder as the tag source', () => {
    const got = parseBookmarksHtml(html);
    expect(got[0].folder).toBe('设计');
    expect(got[1].folder).toBe('工具');
  });

  it('skips non-http links such as bookmarklets', () => {
    expect(parseBookmarksHtml(html).some((b) => b.url.startsWith('javascript:'))).toBe(false);
  });

  it('collapses a link that appears twice', () => {
    expect(parseBookmarksHtml(html).filter((b) => b.url === 'https://example.com/a')).toHaveLength(1);
  });

  it('returns nothing for a file with no links', () => {
    expect(parseBookmarksHtml('<DL><p></DL><p>')).toEqual([]);
  });

  it('turns a bookmark into a page card filed under the folder collection', () => {
    const card = bookmarkToClip({ url: 'https://example.com/a', title: 'A', folder: '设计' }, 1700000000000, 'col-1');
    expect(card.kind).toBe('page');
    expect(card.quote).toBe('');
    expect(card.tags).toEqual([]);
    expect(card.collectionId).toBe('col-1');
    expect(card.source).toEqual({ url: 'https://example.com/a', title: 'A' });
    expect(card.createdAt).toBe(1700000000000);
  });

  it('leaves the collection unset when a link sits outside any folder', () => {
    const card = bookmarkToClip({ url: 'https://x.test/', title: 'X' });
    expect(card.collectionId).toBeUndefined();
    expect(card.tags).toEqual([]);
  });
});

describe('tags', () => {
  it('splits what a person types on commas, semicolons and spaces', () => {
    expect(parseTagInput('设计, 删减；阅读　产品')).toEqual(['设计', '删减', '阅读', '产品']);
  });
  it('drops blank fragments', () => {
    expect(parseTagInput('  , ，; ')).toEqual([]);
  });
  it('keeps the first spelling when a tag repeats in another case', () => {
    expect(mergeTags(['Design'], ['design', 'Design '])).toEqual(['Design']);
  });
  it('appends new tags without reordering the existing ones', () => {
    expect(mergeTags(['a', 'b'], ['c'])).toEqual(['a', 'b', 'c']);
  });
  it('stops at the cap', () => {
    const many = Array.from({ length: MAX_TAGS + 4 }, (_, i) => `t${i}`);
    expect(mergeTags([], many)).toHaveLength(MAX_TAGS);
  });
});

describe('collections', () => {
  const filed = (id: string, collectionId?: string, deletedAt?: number): Clip => ({
    ...clip(id, 'q'),
    ...(collectionId ? { collectionId } : {}),
    ...(deletedAt ? { deletedAt } : {}),
  });
  const col = (id: string, name: string): Collection => ({ id, name, createdAt: 1, updatedAt: 1 });

  it('counts live cards only', () => {
    const counts = countByCollection([
      filed('1', 'a'), filed('2', 'a'), filed('3', 'b'),
      filed('4', 'a', 5000), filed('5'),
    ]);
    expect(counts.get('a')).toBe(2);
    expect(counts.get('b')).toBe(1);
    expect(counts.has('c')).toBe(false);
  });

  it('puts the fuller collection first and breaks ties by name', () => {
    const counts = new Map([['a', 1], ['b', 3], ['c', 1]]);
    const order = orderCollections([col('a', '乙'), col('b', '丙'), col('c', '甲')], counts, 'count');
    expect(order.map((c) => c.id)).toEqual(['b', 'c', 'a']);
  });

  it('sorts by name when asked, empty collections included', () => {
    const counts = new Map<string, number>();
    const order = orderCollections([col('a', '乙'), col('b', '丙'), col('c', '甲')], counts, 'name');
    expect(order.map((c) => c.id)).toEqual(['b', 'c', 'a']);
  });
});

describe('body hits', () => {
  const body = '开头一段无关的话。' + '甲'.repeat(60) + '这里讲删减的取舍，删减不是删除。' + '乙'.repeat(60) + '结尾。';

  it('returns nothing when the query is absent', () => {
    expect(hitSnippetInfo(body, '不存在的词')).toBeNull();
    expect(hitSnippetInfo(body, '   ')).toBeNull();
  });

  it('keeps the match verbatim and adds the words around it', () => {
    const hit = hitSnippetInfo(body, '删减')!;
    expect(hit.match).toBe('删减');
    expect(hit.prefix.endsWith('讲')).toBe(true);
    expect(hit.suffix.startsWith('的取舍')).toBe(true);
    expect(hit.snippet.startsWith('…')).toBe(true);
    expect(hit.snippet.endsWith('…')).toBe(true);
    expect(hit.snippet).toContain('删减');
  });

  it('counts every occurrence, not just the one it shows', () => {
    expect(hitSnippetInfo(body, '删减')!.count).toBe(2);
  });

  it('matches regardless of case', () => {
    const hit = hitSnippetInfo('Designing data-intensive applications', 'DATA')!;
    expect(hit.match).toBe('data');
    expect(hit.count).toBe(1);
  });
});

describe('query filters', () => {
  const tagged = [
    clip('1', '完美是删到不能再删', '代码', ['design']),
    clip('2', 'Make something people want.', '留存', ['startup']),
    clip('3', '慢下来', ''),
  ];
  const other: Clip = {
    ...clip('4', '别处的摘录', ''),
    source: { url: 'https://news.ycombinator.com/item?id=1', title: 'HN', siteName: 'Hacker News' },
  };
  const all = [...tagged, other];
  const ids = (q: string) => {
    const ix = new SearchIndex();
    ix.build(all);
    return ix.search(q).map((h) => h.clip.id).sort();
  };

  it('separates filters from the free text', () => {
    expect(parseQuery('tag:startup site:example.com is:untagged 留存')).toEqual({
      terms: '留存', tags: ['startup'], sites: ['example.com'], untagged: true,
    });
  });

  it('accepts a quoted tag value', () => {
    expect(parseQuery('tag:"content design" x').tags).toEqual(['content design']);
  });

  it('returns matches for a tag alone, newest first', () => {
    expect(ids('tag:startup')).toEqual(['2']);
  });

  it('narrows the text search with a tag', () => {
    expect(ids('tag:design 完美')).toEqual(['1']);
    expect(ids('tag:startup 完美')).toEqual([]);
  });

  it('matches a site by host and by site name', () => {
    expect(ids('site:ycombinator.com')).toEqual(['4']);
    expect(ids('site:"hacker news"')).toEqual(['4']);
  });

  it('is:untagged leaves out tagged cards', () => {
    expect(ids('is:untagged')).toEqual(['3', '4']);
  });

  it('keeps an unsupported is: value as text instead of filtering', () => {
    const parsed = parseQuery('is:image');
    expect(parsed.untagged).toBe(false);
    expect(parsed.terms).toBe('is:image');
  });
});

describe('normalizeUrl', () => {
  it('drops utm params and hash', () => {
    expect(normalizeUrl('https://a.com/p?utm_source=x&id=3#sec'))
      .toBe('https://a.com/p?id=3');
  });
  it('keeps meaningful params', () => {
    expect(normalizeUrl('https://a.com/s?q=test')).toBe('https://a.com/s?q=test');
  });
  it('root slash normalization', () => {
    expect(normalizeUrl('https://a.com/')).toBe('https://a.com');
  });
  it('preserves trailing slashes on non-root paths', () => {
    expect(normalizeUrl('https://a.com/post/')).toBe('https://a.com/post/');
    expect(normalizeUrl('https://a.com/post/?id=3')).toBe('https://a.com/post/?id=3');
  });
  it('does not turn opaque root URLs into null', () => {
    expect(normalizeUrl('file:///')).toBe('file:///');
    expect(normalizeUrl('chrome://settings/')).toBe('chrome://settings/');
  });
  it('preserves credentials when collapsing a root slash', () => {
    expect(normalizeUrl('https://user:pass@a.com/')).toBe('https://user:pass@a.com');
    expect(normalizeUrl('https://a.com/?id=3')).toBe('https://a.com?id=3');
  });
});

describe('normalizePageUrl', () => {
  it('keeps the hash for hash-routed SPAs', () => {
    expect(normalizePageUrl('https://a.com/app?utm_source=x#/route/a'))
      .toBe('https://a.com/app#/route/a');
  });
  it('still drops tracking params', () => {
    expect(normalizePageUrl('https://a.com/p?fbclid=1&id=3'))
      .toBe('https://a.com/p?id=3');
  });
});

describe('textFragmentUrl', () => {
  it('short quote encoded whole and keeps an ordinary hash', () => {
    const u = textFragmentUrl('https://a.com/p#x', 'hello world');
    expect(u).toBe('https://a.com/p#x:~:text=hello%20world');
  });
  it('adds a directive when there is no hash', () => {
    expect(textFragmentUrl('https://a.com/p', 'hello world'))
      .toBe('https://a.com/p#:~:text=hello%20world');
  });
  it('replaces an existing text directive', () => {
    const u = textFragmentUrl('https://a.com/p#:~:text=old', 'new');
    expect(u).toBe('https://a.com/p#:~:text=new');
  });
  it('uses prefix and suffix to disambiguate repeated text', () => {
    const u = textFragmentUrl('https://a.com/p', 'apple', 'B:', ' end');
    expect(u).toContain('B%3A-');
    expect(u).toContain('apple');
    expect(u).toContain('-end');
  });
  it('long quote uses start,end', () => {
    const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
    const u = textFragmentUrl('https://a.com', long);
    expect(u).toContain(',');
    expect(u).toContain('word0');
    expect(u).toContain('word59');
  });
});

describe('siteNameOf', () => {
  it('strips www', () => {
    expect(siteNameOf('https://www.example.com/x')).toBe('example.com');
  });
});

describe('markdown export', () => {
  it('contains quote, note and source', () => {
    const md = clipsToMarkdown([clip('1', '一句好话', '我的想法', ['标签'])]);
    expect(md).toContain('> 一句好话');
    expect(md).toContain('我的想法');
    expect(md).toContain('https://example.com/a');
    expect(md).toContain('`标签`');
  });
});

describe('single card markdown', () => {
  it('puts front matter first and keeps the quote as a blockquote', () => {
    const md = clipToMarkdown(clip('1', '一句好话', '我的想法', ['标签', 'reading']));
    expect(md.startsWith('---\n')).toBe(true);
    expect(md).toContain('title: "Example"');
    expect(md).toContain('url: "https://example.com/a"');
    expect(md).toContain('kind: text');
    expect(md).toContain('tags:\n  - "标签"\n  - "reading"');
    expect(md).toContain('> 一句好话');
    expect(md).toContain('我的想法');
    // front matter must be closed before the body starts
    expect(md.indexOf('---\n', 4)).toBeLessThan(md.indexOf('> 一句好话'));
  });

  it('omits tags and unknown fields instead of writing empty keys', () => {
    const md = clipToMarkdown(clip('2', 'q'));
    expect(md).not.toContain('tags:');
    expect(md).not.toContain('author:');
    expect(md).not.toContain('published:');
    expect(md).not.toContain('image:');
  });

  it('escapes quotes and newlines so the front matter stays valid YAML', () => {
    const c = clip('3', 'q');
    c.source.title = 'He said "hi"\nthen left';
    const md = clipToMarkdown(c);
    expect(md).toContain('title: "He said \\"hi\\" then left"');
  });

  it('keeps image and page kinds in their own fields', () => {
    const img = clip('4', 'shot');
    img.kind = 'image';
    img.imageUrl = 'https://a.com/i.png';
    const md = clipToMarkdown(img);
    expect(md).toContain('image: "https://a.com/i.png"');
    expect(md).toContain('![](https://a.com/i.png)');
  });

  it('builds a filename a vault accepts', () => {
    const c = clip('5', 'q');
    c.source.title = 'A/B: test? <draft>';
    c.createdAt = new Date(2026, 11, 28).getTime();
    const name = markdownFilenameFor(c);
    expect(name).toBe('2026-12-28-A B test draft.md');
    expect(name).not.toMatch(/[\\/:*?"<>|]/);
  });

  it('falls back to a placeholder when the title is empty', () => {
    const c = clip('6', 'q');
    c.source.title = '';
    c.source.url = '';
    expect(markdownFilenameFor(c)).toMatch(/^\d{4}-\d{2}-\d{2}-clip\.md$/);
  });
});

describe('bundle parsing', () => {
  it('accepts valid bundle', () => {
    const b = { app: 'marklet', version: 1, exportedAt: 1, clips: [] };
    expect(parseBundle(JSON.stringify(b))).not.toBeNull();
  });
  it('rejects garbage', () => {
    expect(parseBundle('not json')).toBeNull();
    expect(parseBundle('{"app":"other"}')).toBeNull();
  });
});

describe('dailyPick', () => {
  const clips = Array.from({ length: 10 }, (_, i) => clip(String(i), `q${i}`));
  it('same seed same result', () => {
    expect(dailyPick(clips, 3, 42).map((c) => c.id))
      .toEqual(dailyPick(clips, 3, 42).map((c) => c.id));
  });
  it('different seed usually differs', () => {
    const a = dailyPick(clips, 3, 42).map((c) => c.id).join();
    const b = dailyPick(clips, 3, 43).map((c) => c.id).join();
    expect(a).not.toBe(b);
  });
  it('small pool returns all', () => {
    expect(dailyPick(clips.slice(0, 2), 3, 1)).toHaveLength(2);
  });
  it('pinned cards take the first slots', () => {
    const pinned = clips.map((c, i) => (i === 4 || i === 7 ? { ...c, pinnedAt: 2000 } : c));
    const got = dailyPick(pinned, 2, 42).map((c) => c.id).sort();
    expect(got).toEqual(['4', '7']);
  });
  it('pinned cards fill what is left when there are fewer than the count', () => {
    const pinned = clips.map((c, i) => (i === 2 ? { ...c, pinnedAt: 2000 } : c));
    const got = dailyPick(pinned, 3, 42);
    expect(got).toHaveLength(3);
    expect(got[0].id).toBe('2');
    expect(new Set(got.map((c) => c.id)).size).toBe(3);
  });
});

// ---------- P1: whole-page clips, citations ----------

function pageClip(over: Partial<Clip> = {}): Clip {
  return {
    id: 'p1', kind: 'page', quote: '论读书', note: '', tags: [],
    pageContent: '读书足以怡情，足以傅彩，足以长才。其怡情也，最见于独处幽居之时。',
    source: {
      url: 'https://example.com/essay', title: '论读书', siteName: 'example.com',
      author: '培根', publishedAt: new Date(2024, 4, 12).getTime(),
    },
    createdAt: new Date(2026, 11, 1).getTime(), updatedAt: 1000,
    ...over,
  };
}

describe('search covers page body', () => {
  it('finds a page clip by a word only present in its body', () => {
    const ix = new SearchIndex();
    ix.build([pageClip(), clip('1', '完全不同的一句话')]);
    const hits = ix.search('幽居');
    expect(hits.length).toBe(1);
    expect(hits[0].clip.id).toBe('p1');
  });
  it('body match ranks below a quote match', () => {
    const ix = new SearchIndex();
    ix.build([pageClip(), clip('1', '独处幽居')]);
    expect(ix.search('幽居')[0].clip.id).toBe('1');
  });
});

describe('citation export', () => {
  const accessed = new Date(2026, 11, 5).getTime();

  it('GB/T 7714 keeps author, title, publish date, access date, url', () => {
    const s = citeClip(pageClip(), 'gbt7714', accessed);
    expect(s).toBe('培根. 论读书[EB/OL]. (2024-05-12)[2026-12-05]. https://example.com/essay.');
  });
  it('GB/T falls back to site name, then 佚名', () => {
    const noAuthor = pageClip({ source: { url: 'https://a.com/x', title: '标题', siteName: 'a.com' } });
    expect(citeClip(noAuthor, 'gbt7714', accessed)).toContain('a.com. 标题');
    const bare = pageClip({ source: { url: 'https://a.com/x', title: '标题' } });
    expect(citeClip(bare, 'gbt7714', accessed)).toContain('佚名. 标题');
  });
  it('APA uses site as group author and n.d. when no date', () => {
    const c = pageClip({ source: { url: 'https://a.com/x', title: '标题', siteName: 'a.com' } });
    expect(citeClip(c, 'apa', accessed))
      .toBe('a.com. (n.d.). 标题. https://a.com/x');
  });
  it('APA with author and date', () => {
    expect(citeClip(pageClip(), 'apa', accessed))
      .toBe('培根. (2024, May 12). 论读书. example.com. https://example.com/essay');
  });
  it('one citation per source url', () => {
    const text = clipsToCitations(
      [pageClip(), pageClip({ id: 'p2', quote: '另一段' }), clip('9', '别的页面')],
      'apa', accessed,
    );
    expect(text.match(/\[\d+\]/g)).toHaveLength(2);
    expect(text).toContain('论读书');
  });
});

describe('markdown export of new kinds', () => {
  it('page clip keeps its body', () => {
    const md = clipsToMarkdown([pageClip()]);
    expect(md).toContain('> 论读书');
    expect(md).toContain('幽居');
  });
  it('image clip becomes a markdown image', () => {
    const c = pageClip({ kind: 'image', quote: '封面', pageContent: undefined, imageUrl: 'https://a.com/i.png' });
    expect(clipsToMarkdown([c])).toContain('![](https://a.com/i.png)');
  });
  it('caps very long page bodies at 20k chars', () => {
    const c = pageClip({ pageContent: 'a'.repeat(50_000) });
    const md = clipsToMarkdown([c]);
    expect(md.length).toBeLessThan(30_000);
  });
});

describe('anchor resolution', () => {
  const map = (text: string) => ({
    text,
    nodes: [{ node: {} as Text, start: 0, end: text.length }],
  });

  it('prefers the occurrence whose context still matches over a stale offset', () => {
    const text = 'apple and then B:apple end';
    const offset = text.lastIndexOf('apple');
    const found = resolveAnchor(
      { exact: 'apple', prefix: 'B:', suffix: ' end', textOffset: 0 },
      map(text),
    );
    expect(found?.offset).toBe(offset);
  });

  it('keeps the stored offset when the context agrees', () => {
    const text = 'B:apple end';
    const found = resolveAnchor(
      { exact: 'apple', prefix: 'B:', suffix: ' end', textOffset: 2 },
      map(text),
    );
    expect(found?.offset).toBe(2);
  });
});

/** Read back a stored zip the way a file manager would: EOCD, then the central directory. */
function readZip(bytes: Uint8Array): { name: string; content: string }[] {
  const view = new DataView(bytes.buffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  expect(eocd).toBeGreaterThanOrEqual(0);
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const files: { name: string; content: string }[] = [];
  for (let i = 0; i < count; i++) {
    expect(view.getUint32(p, true)).toBe(0x02014b50);
    const size = view.getUint32(p + 24, true);
    const nameLen = view.getUint16(p + 28, true);
    const local = view.getUint32(p + 42, true);
    const name = decoder.decode(bytes.slice(p + 46, p + 46 + nameLen));
    expect(view.getUint32(local, true)).toBe(0x04034b50);
    const dataStart = local + 30 + view.getUint16(local + 26, true);
    files.push({ name, content: decoder.decode(bytes.slice(dataStart, dataStart + size)) });
    p += 46 + nameLen;
  }
  return files;
}

describe('zip packaging', () => {
  it('leaves the archive readable and keeps UTF-8 names', () => {
    const zip = createZip([
      { name: '2026-12-28-第一张.md', content: '---\ntitle: "第一张"\n---\n\n> 一句\n' },
      { name: '2026-12-28-second.md', content: 'plain\n' },
    ], new Date(2026, 11, 28).getTime());
    const files = readZip(zip);
    expect(files.map((f) => f.name)).toEqual(['2026-12-28-第一张.md', '2026-12-28-second.md']);
    expect(files[0].content).toContain('> 一句');
    expect(files[1].content).toBe('plain\n');
  });

  it('handles an empty archive without inventing entries', () => {
    expect(readZip(createZip([]))).toEqual([]);
  });
});

describe('one file per card', () => {
  it('sorts newest first and disambiguates identical titles', () => {
    const a = clip('1', 'q1');
    const b = clip('2', 'q2');
    a.source.title = 'Same title';
    b.source.title = 'Same title';
    a.createdAt = new Date(2026, 11, 28).getTime();
    b.createdAt = new Date(2026, 11, 28).getTime();
    const files = clipsToMarkdownFiles([b, a]);
    expect(files.map((f) => f.name)).toEqual(['2026-12-28-Same title.md', '2026-12-28-Same title-2.md']);
    expect(new Set(files.map((f) => f.name)).size).toBe(2);
    for (const f of files) expect(f.content.startsWith('---\n')).toBe(true);
  });
});
