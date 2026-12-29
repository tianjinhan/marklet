const TRACKING_PARAMS = /^(utm_|fbclid$|gclid$|msclkid$|spm$|scm$|ref_src$|ref_url$|igshid$|mc_cid$|mc_eid$)/i;

/** Normalize a URL for dedupe & citation: drop tracking params and hash. */
export function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = '';
    const keep: [string, string][] = [];
    u.searchParams.forEach((v, k) => {
      if (!TRACKING_PARAMS.test(k)) keep.push([k, v]);
    });
    u.search = '';
    for (const [k, v] of keep) u.searchParams.append(k, v);
    // A trailing slash can distinguish a non-root resource. Collapse only
    // root URLs with a meaningful origin, without discarding credentials or
    // turning opaque origins into "null".
    if (u.pathname === '/' && u.origin !== 'null') {
      u.pathname = '';
      return u.toString().replace(/\/(?=\?|$)/, '');
    }
    return u.toString();
  } catch {
    return raw;
  }
}

/**
 * Normalize the actual page address for highlight binding. Unlike normalizeUrl,
 * this keeps the hash: hash-routed SPAs use it as part of the page identity.
 */
export function normalizePageUrl(raw: string): string {
  const clean = normalizeUrl(raw);
  try {
    const hash = new URL(raw).hash;
    return hash ? `${clean}${hash}` : clean;
  } catch {
    return clean;
  }
}

const FRAGMENT_SHORT_LIMIT = 180;
const FRAGMENT_EDGE = 80;
const CONTEXT_LIMIT = 48;

function compact(value: string | undefined): string {
  return (value ?? '').replace(/\s+/gu, ' ').trim();
}

/** Build a Text Fragment URL that scrolls to & flashes the quoted text.
 *  Preserves an ordinary hash (e.g. `#/route`) and replaces an existing
 *  text directive instead of stacking a second one. */
export function textFragmentUrl(url: string, exact: string, prefix?: string, suffix?: string): string {
  const quote = compact(exact);
  if (!quote) return url;

  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return url;

    const hash = u.hash.slice(1);
    const ordinaryHash = hash.split(':~:')[0];
    const selected = quote.length <= FRAGMENT_SHORT_LIMIT
      ? encodeURIComponent(quote)
      : `${encodeURIComponent(quote.slice(0, FRAGMENT_EDGE))},${encodeURIComponent(quote.slice(-FRAGMENT_EDGE))}`;
    const before = compact(prefix).slice(-CONTEXT_LIMIT);
    const after = compact(suffix).slice(0, CONTEXT_LIMIT);
    const text = `${before ? `${encodeURIComponent(before)}-,` : ''}${selected}${after ? `,-${encodeURIComponent(after)}` : ''}`;
    u.hash = `${ordinaryHash ? `${ordinaryHash}:~:` : ':~:'}text=${text}`;
    return u.toString();
  } catch {
    return url;
  }
}

export function siteNameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
