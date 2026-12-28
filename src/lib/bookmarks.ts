import type { Clip } from './types';
import { newId } from './id';
import { normalizeUrl } from './url';

/** One link from a browser's exported bookmark file. */
export interface BookmarkEntry {
  url: string;
  title: string;
  /** Innermost folder that held the link, used as the card's tag. */
  folder?: string;
}

const TOKEN = /<h3[^>]*>([\s\S]*?)<\/h3>|<(dl)\b[^>]*>|<\/(dl)\s*>|<a\b[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
};

function decodeEntities(text: string): string {
  return text.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (whole, body: string) => {
    const key = body.toLowerCase();
    if (key in NAMED) return NAMED[key];
    const code = key.startsWith('#x')
      ? Number.parseInt(key.slice(2), 16)
      : key.startsWith('#')
        ? Number.parseInt(key.slice(1), 10)
        : Number.NaN;
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

function textOf(markup: string): string {
  return decodeEntities(markup.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

/**
 * Reads the Netscape bookmark format every browser exports (Chrome, Edge,
 * Firefox, Safari). A folder is announced by `<H3>` before the `<DL>` that
 * holds its links, so the folder name is kept pending until that list opens.
 */
export function parseBookmarksHtml(html: string): BookmarkEntry[] {
  const entries: BookmarkEntry[] = [];
  const folders: (string | undefined)[] = [];
  const seen = new Set<string>();
  let pending: string | undefined;

  for (const match of html.matchAll(TOKEN)) {
    const [whole, heading, open, close, href, label] = match;
    if (heading !== undefined) {
      pending = textOf(heading) || undefined;
      continue;
    }
    if (open) {
      folders.push(pending);
      pending = undefined;
      continue;
    }
    if (close) {
      folders.pop();
      continue;
    }
    // Browsers escape the ampersand in query strings, so decode before parsing.
    const raw = decodeEntities(href ?? '').trim();
    if (!/^https?:\/\//i.test(raw)) continue;
    const url = normalizeUrl(raw);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const folder = [...folders].reverse().find((name) => !!name);
    entries.push({ url, title: textOf(label ?? '') || url, folder });
  }
  return entries;
}

/**
 * A bookmark has no quote; the card stands for the page, not for a sentence.
 * Its folder becomes a collection, which is what a folder is: one place where
 * links are kept together.
 */
export function bookmarkToClip(entry: BookmarkEntry, createdAt = Date.now(), collectionId?: string): Clip {
  return {
    id: newId(),
    kind: 'page',
    quote: '',
    note: '',
    tags: [],
    ...(collectionId ? { collectionId } : {}),
    source: { url: entry.url, title: entry.title },
    createdAt,
    updatedAt: createdAt,
  };
}
