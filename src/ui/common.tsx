import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Clip, Settings } from '../lib/types';
import { DEFAULT_SETTINGS } from '../lib/types';
import { getSettings, onSettingsChanged } from '../lib/settings';
import { dict, resolveLang, fmt, type Dict } from '../lib/i18n';
import { textFragmentUrl } from '../lib/url';

export function useSettings(): [Settings, Dict] {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  useEffect(() => {
    void getSettings().then(setSettings);
    return onSettingsChanged(setSettings);
  }, []);
  useEffect(() => {
    const dark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }, [settings.theme]);
  return [settings, dict(resolveLang(settings.lang))];
}

/** Highlight query hits inside text. Caps marks so a one-letter query on a
 * 100k-character page clip cannot create tens of thousands of React nodes. */
export function markHits(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: ReactNode[] = [];
  let i = 0, key = 0, marks = 0;
  while (i < text.length) {
    const idx = lower.indexOf(needle, i);
    if (idx === -1) { parts.push(text.slice(i)); break; }
    if (idx > i) parts.push(text.slice(i, idx));
    if (marks < 200) {
      parts.push(<mark className="hit" key={key++}>{text.slice(idx, idx + q.length)}</mark>);
      marks++;
    } else {
      parts.push(text.slice(idx, idx + q.length));
    }
    i = idx + q.length;
  }
  return parts;
}

/** Body-hit excerpts live in lib so they can be tested without React. */
export { hitSnippetInfo, type BodyHit } from '../lib/snippet';

export function dateLabel(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function timeLabel(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Timeline heading: today/yesterday stay human, older dates stay exact. */
export function dateHeading(ts: number, todayLabel = '今天', yesterdayLabel = '昨天'): string {
  const d = new Date(ts);
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(today) - start(d)) / 86400000);
  if (days === 0) return todayLabel;
  if (days === 1) return yesterdayLabel;
  return dateLabel(ts);
}

export function ClipMeta({ clip, t }: { clip: Clip; t: Dict }) {
  // Page clips jump to the article itself; image clips open the picture;
  // only text clips can use a Text Fragment to re-find the exact sentence.
  const sourceUrl = clip.source.pageUrl || clip.source.url;
  const href =
    clip.kind === 'image' && clip.imageUrl
      ? clip.imageUrl
      : clip.kind === 'page'
        ? sourceUrl
        : textFragmentUrl(sourceUrl, clip.quote, clip.source.anchor?.prefix, clip.source.anchor?.suffix);
  return (
    <div className="clip-meta">
      <a href={href} target="_blank" rel="noopener noreferrer" title={clip.source.title}>
        {clip.source.siteName || clip.source.title || clip.source.url}
      </a>
      <span>{dateLabel(clip.createdAt)} {timeLabel(clip.createdAt)}</span>
      {clip.tags.map((tag) => <span className="tag-chip" key={tag}>{tag}</span>)}
    </div>
  );
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export type ShowToast = (msg: string, action?: ToastAction) => void;

export function useToast(): [ReactNode, ShowToast] {
  const [state, setState] = useState<{ msg: string; action?: ToastAction } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback<ShowToast>((msg, action) => {
    window.clearTimeout(timer.current);
    setState({ msg, action });
    // Actions need a longer window than a plain confirmation.
    timer.current = window.setTimeout(() => setState(null), action ? 6000 : 2200);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!state) return [null, show];
  return [
    <div className="toast-bar" key="toast">
      <span>{state.msg}</span>
      {state.action && (
        <button
          className="toast-action"
          onClick={() => {
            const action = state.action;
            setState(null);
            window.clearTimeout(timer.current);
            action?.onClick();
          }}
        >
          {state.action.label}
        </button>
      )}
    </div>,
    show,
  ];
}

export { fmt };
