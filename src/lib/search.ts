import type { Clip } from './types';

const CJK = /[㐀-鿿豈-﫿]/;
const WORD = /[a-zA-Z0-9_]+/g;
/** Whole-page clips can hold 100k chars; indexing all of it multiplies memory. */
const BODY_INDEX_LIMIT = 30_000;

/** Tokenize: CJK -> character bigrams (+ unigrams for single chars), Latin -> lowercase words. */
export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  const lower = text.toLowerCase();
  for (const m of lower.matchAll(WORD)) tokens.push(m[0]);
  // CJK runs
  const runs = lower.split(/[^㐀-鿿豈-﫿]+/).filter(Boolean);
  for (const run of runs) {
    if (run.length === 1) {
      tokens.push(run);
    } else {
      for (let i = 0; i < run.length - 1; i++) tokens.push(run.slice(i, i + 2));
    }
  }
  return tokens;
}

export interface SearchHit {
  clip: Clip;
  score: number;
}

interface DocEntry {
  clip: Clip;
  quoteTokens: Set<string>;
  noteTokens: Set<string>;
  tagTokens: Set<string>;
  titleTokens: Set<string>;
  /** whole-page clips carry their article text here; it must stay searchable */
  bodyTokens: Set<string>;
}

export class SearchIndex {
  private docs = new Map<string, DocEntry>();
  private df = new Map<string, number>();

  build(clips: Clip[]): void {
    this.docs.clear();
    this.df.clear();
    for (const clip of clips) this.addDoc(clip);
  }

  private addDoc(clip: Clip): void {
    const entry: DocEntry = {
      clip,
      quoteTokens: new Set(tokenize(clip.quote)),
      noteTokens: new Set(tokenize(clip.note ?? '')),
      tagTokens: new Set(clip.tags.flatMap((t) => tokenize(t))),
      titleTokens: new Set(tokenize(clip.source.title ?? '')),
      bodyTokens: new Set(tokenize((clip.pageContent ?? '').slice(0, BODY_INDEX_LIMIT))),
    };
    this.docs.set(clip.id, entry);
    const all = new Set([
      ...entry.quoteTokens, ...entry.noteTokens, ...entry.tagTokens,
      ...entry.titleTokens, ...entry.bodyTokens,
    ]);
    for (const t of all) this.df.set(t, (this.df.get(t) ?? 0) + 1);
  }

  search(query: string, limit = 200): SearchHit[] {
    const raw = query.trim();
    if (!raw) return [];
    const { terms, tags, sites, untagged } = parseQuery(raw);
    const filtered = tags.length > 0 || sites.length > 0 || untagged;
    if (!terms && !filtered) return [];
    const hit: SearchHit[] = [];
    const qTokens = tokenize(terms);
    // Filters alone: newest first, no relevance score to speak of.
    if (!terms || qTokens.length === 0) {
      for (const doc of this.docs.values()) {
        if (!passesFilters(doc.clip, tags, sites, untagged)) continue;
        hit.push({ clip: doc.clip, score: 0 });
      }
      hit.sort((a, b) => b.clip.createdAt - a.clip.createdAt);
      return hit.slice(0, limit);
    }
    const N = Math.max(this.docs.size, 1);
    const rawLower = terms.toLowerCase();
    for (const doc of this.docs.values()) {
      if (!passesFilters(doc.clip, tags, sites, untagged)) continue;
      let score = 0;
      let matched = 0;
      for (const t of qTokens) {
        const idf = Math.log(1 + N / (1 + (this.df.get(t) ?? 0)));
        let s = 0;
        if (doc.quoteTokens.has(t)) s += 3 * idf;
        if (doc.noteTokens.has(t)) s += 2.5 * idf;
        if (doc.tagTokens.has(t)) s += 2 * idf;
        if (doc.bodyTokens.has(t)) s += 1.5 * idf;
        if (doc.titleTokens.has(t)) s += 1 * idf;
        if (s > 0) matched++;
        score += s;
      }
      if (matched === 0) continue;
      if (qTokens.length > 2 && matched < Math.ceil(qTokens.length * 0.6)) continue;
      if (doc.clip.quote.toLowerCase().includes(rawLower)) score += 6;
      if ((doc.clip.note ?? '').toLowerCase().includes(rawLower)) score += 4;
      if ((doc.clip.pageContent ?? '').toLowerCase().includes(rawLower)) score += 2;
      score += Math.min(1, doc.clip.createdAt / Date.now());
      hit.push({ clip: doc.clip, score });
    }
    hit.sort((a, b) => b.score - a.score);
    return hit.slice(0, limit);
  }
}

export function hasCJK(text: string): boolean {
  return CJK.test(text);
}

/** `tag:name`, `site:example.com`, `is:untagged`; everything else is free text. */
export interface ParsedQuery {
  terms: string;
  tags: string[];
  sites: string[];
  untagged: boolean;
}

const FILTER = /(^|\s)(tag|site|is):(?:"([^"]*)"|(\S+))/gi;

export function parseQuery(raw: string): ParsedQuery {
  const tags: string[] = [];
  const sites: string[] = [];
  let untagged = false;
  const terms = raw.replace(FILTER, (whole, _lead, key: string, quoted, bare) => {
    const value = (quoted ?? bare ?? '').trim();
    const k = key.toLowerCase();
    if (!value) return ' ';
    if (k === 'tag') tags.push(value.toLowerCase());
    else if (k === 'site') sites.push(value.toLowerCase());
    else if (k === 'is' && value.toLowerCase() === 'untagged') untagged = true;
    else return whole; // unknown filter: keep it as text so nothing silently drops
    return ' ';
  });
  return { terms: terms.trim(), tags, sites, untagged };
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function passesFilters(clip: Clip, tags: string[], sites: string[], untagged: boolean): boolean {
  if (untagged && clip.tags.length > 0) return false;
  if (tags.length > 0) {
    const own = clip.tags.map((x) => x.toLowerCase());
    if (!tags.every((t) => own.includes(t))) return false;
  }
  if (sites.length > 0) {
    const host = hostOf(clip.source.url);
    const name = (clip.source.siteName ?? '').toLowerCase();
    const ok = sites.some((s) => host === s || host.endsWith('.' + s) || (!!name && name.includes(s)));
    if (!ok) return false;
  }
  return true;
}
