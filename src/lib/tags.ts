// Tags are free-form strings, so two spellings of one word would otherwise
// become two filters. The editor and the bulk actions share one merge rule.

export const MAX_TAGS = 8;

/** Keep the first spelling of each tag, ignoring case, and cap the list. */
export function mergeTags(existing: string[], incoming: string[], max = MAX_TAGS): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of [...existing, ...incoming]) {
    const tag = raw.trim();
    if (!tag) continue;
    const key = tag.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= max) break;
  }
  return out;
}

/** Split one typed line into tags: commas (half or full width), semicolons, spaces. */
export function parseTagInput(input: string): string[] {
  return mergeTags([], input.split(/[,，;；\s]+/));
}
