// A body hit is shown as a short window around the first match, and offered as a
// link back to the page. The window has to carry the words on either side of the
// match, because a Text Fragment with the match alone tends to land on the first
// similar sentence instead of the one this card was saved from.

/** Characters kept on each side of the match; anchor.ts uses the same window. */
const CONTEXT_LEN = 32;

export interface BodyHit {
  /** Display window, with ellipses where the text was cut. */
  snippet: string;
  /** The matching text exactly as it appears on the page, for a Text Fragment. */
  match: string;
  prefix: string;
  suffix: string;
  /** How many times the query appears in the body, so one window does not read as the only hit. */
  count: number;
}

/** A short window around the first body hit, plus the surrounding words a Text
 * Fragment needs to land on that exact sentence instead of the first similar one. */
export function hitSnippetInfo(text: string, query: string, radius = 40): BodyHit | null {
  const q = query.trim();
  if (!q) return null;
  const hay = text.toLowerCase();
  const needle = q.toLowerCase();
  const idx = hay.indexOf(needle);
  if (idx === -1) return null;
  let count = 0;
  for (let at = idx; at !== -1; at = hay.indexOf(needle, at + needle.length)) count++;
  const start = Math.max(0, idx - radius);
  const end = Math.min(text.length, idx + q.length + radius);
  return {
    snippet: `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`,
    match: text.slice(idx, idx + q.length),
    prefix: text.slice(Math.max(0, idx - CONTEXT_LEN), idx),
    suffix: text.slice(idx + q.length, idx + q.length + CONTEXT_LEN),
    count,
  };
}

