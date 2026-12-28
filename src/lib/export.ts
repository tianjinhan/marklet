import type { Clip, ExportBundle } from './types';

function dateStr(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function clipsToMarkdown(clips: Clip[]): string {
  const lines: string[] = ['# Marklet Export', '', `> ${clips.length} clips · ${dateStr(Date.now())}`, ''];
  // group by date
  const byDate = new Map<string, Clip[]>();
  for (const c of [...clips].sort((a, b) => b.createdAt - a.createdAt)) {
    const d = dateStr(c.createdAt);
    if (!byDate.has(d)) byDate.set(d, []);
    byDate.get(d)!.push(c);
  }
  for (const [date, group] of byDate) {
    lines.push(`## ${date}`, '');
    for (const c of group) {
      const quote = c.quote.split('\n').map((l) => `> ${l}`).join('\n');
      lines.push(quote, '');
      if (c.kind === 'image' && c.imageUrl) lines.push(`![](${c.imageUrl})`, '');
      if (c.note) lines.push(c.note, '');
      if (c.kind === 'page' && c.pageContent) {
        // Whole-page clips keep their body; cap so a giant article cannot bloat the file.
        lines.push(c.pageContent.slice(0, 20000), '');
      }
      const meta: string[] = [`[${c.source.title || c.source.url}](${c.source.url})`];
      if (c.tags.length) meta.push(c.tags.map((t) => `\`${t}\``).join(' '));
      lines.push(`— ${meta.join(' · ')}`, '', '---', '');
    }
  }
  return lines.join('\n');
}

function timestamp(ts: number, withTime: boolean): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return withTime ? `${day} ${p(d.getHours())}:${p(d.getMinutes())}` : day;
}

/** Keep a YAML scalar on one line and safe to quote. */
function yamlString(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ')}"`;
}

/**
 * Front matter for a single card, in the shape vault tools (Obsidian, Logseq)
 * index: `tags` as a block list, dates as `YYYY-MM-DD`, nothing invented when a
 * field is unknown. One card per file is what those tools actually read; the
 * concatenated export stays for backups and printing.
 */
export function clipFrontmatter(c: Clip): string {
  const lines: string[] = ['---', `title: ${yamlString(c.source.title || c.source.url)}`, `url: ${yamlString(c.source.url)}`];
  if (c.source.pageUrl && c.source.pageUrl !== c.source.url) lines.push(`page: ${yamlString(c.source.pageUrl)}`);
  if (c.source.siteName) lines.push(`site: ${yamlString(c.source.siteName)}`);
  if (c.source.author) lines.push(`author: ${yamlString(c.source.author)}`);
  if (c.source.publishedAt) lines.push(`published: ${timestamp(c.source.publishedAt, false)}`);
  lines.push(`clipped: ${timestamp(c.createdAt, true)}`);
  lines.push(`kind: ${c.kind}`);
  if (c.kind === 'image' && c.imageUrl) lines.push(`image: ${yamlString(c.imageUrl)}`);
  if (c.tags.length) {
    lines.push('tags:');
    for (const tag of c.tags) lines.push(`  - ${yamlString(tag)}`);
  }
  lines.push('---', '');
  return lines.join('\n');
}

/** One card as a standalone Markdown file. */
export function clipToMarkdown(c: Clip): string {
  const body: string[] = [clipFrontmatter(c)];
  body.push(c.quote.split('\n').map((l) => `> ${l}`).join('\n'), '');
  if (c.kind === 'image' && c.imageUrl) body.push(`![](${c.imageUrl})`, '');
  if (c.note) body.push(c.note, '');
  if (c.kind === 'page' && c.pageContent) body.push(c.pageContent.slice(0, 20000), '');
  body.push(`[${c.source.title || c.source.url}](${c.source.url})`, '');
  return body.join('\n');
}

/** A filename a vault will accept: no path separators, no reserved or control characters. */
export function markdownFilenameFor(c: Clip): string {
  const raw = (c.source.title || c.source.url || 'clip')
    .replace(/[\\/:*?"<>|#^[\]{}\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48)
    .replace(/[.\s]+$/, '');
  return `${timestamp(c.createdAt, false)}-${raw || 'clip'}.md`;
}

/** One file per card, newest first, with collision-free case-insensitive filenames. */
export function clipsToMarkdownFiles(clips: Clip[]): { name: string; content: string; mtime: number }[] {
  const used = new Set<string>();
  return [...clips]
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((c) => {
      const base = markdownFilenameFor(c);
      let name = base;
      let suffix = 2;
      while (used.has(name.toLowerCase())) {
        name = base.replace(/\.md$/, `-${suffix}.md`);
        suffix += 1;
      }
      used.add(name.toLowerCase());
      return { name, content: clipToMarkdown(c), mtime: c.createdAt };
    });
}

export function downloadBytes(filename: string, bytes: Uint8Array, mime: string): void {
  const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function bundleFilename(): string {
  return `marklet-backup-${dateStr(Date.now())}.json`;
}

export function markdownFilename(): string {
  return `marklet-${dateStr(Date.now())}.md`;
}

export function vaultFilename(): string {
  return `marklet-notes-${dateStr(Date.now())}.zip`;
}

export function parseBundle(text: string): ExportBundle | null {
  try {
    const v = JSON.parse(text);
    if (v?.app === 'marklet' && (v?.version === 1 || v?.version === 2) && Array.isArray(v.clips)) return v;
    return null;
  } catch {
    return null;
  }
}
