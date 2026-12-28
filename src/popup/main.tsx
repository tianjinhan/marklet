import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Clip } from '../lib/types';
import { listActive, dailyPick, daySeed, logReview, reviewRecency } from '../lib/db';
import { SearchIndex } from '../lib/search';
import { useSettings, ClipMeta, markHits } from '../ui/common';
import { onDataChanged } from '../lib/bus';

function Popup() {
  const [settings, t] = useSettings();
  const [clips, setClips] = useState<Clip[]>([]);
  const [recency, setRecency] = useState<Map<string, number>>(new Map());
  const [query, setQuery] = useState('');
  const [shuffle, setShuffle] = useState(0);

  useEffect(() => {
    const load = () => {
      void listActive().then(setClips);
      void reviewRecency().then(setRecency);
    };
    load();
    return onDataChanged(load);
  }, []);

  const index = useMemo(() => {
    const ix = new SearchIndex();
    ix.build(clips);
    return ix;
  }, [clips]);

  const results = useMemo(
    () => (query.trim() ? index.search(query, 8).map((h) => h.clip) : []),
    [query, index],
  );
  const recent = useMemo(() => clips.slice(0, 5), [clips]);
  const review = useMemo(() => {
    if (!settings.dailyReview) return [];
    // Never show a card twice: the recent list already occupies the top.
    const recentIds = new Set(recent.map((c) => c.id));
    const pool = clips.filter((c) => !recentIds.has(c.id));
    // Prefer cards that have not been recalled in the last three days; the
    // review log used to be written but never read, so the pick was pure random.
    const staleAfter = Date.now() - 3 * 86_400_000;
    const stale = pool.filter((c) => (recency.get(c.id) ?? 0) < staleAfter);
    return dailyPick(stale.length >= 3 ? stale : pool, 3, daySeed(shuffle));
  }, [clips, recent, recency, settings.dailyReview, shuffle]);

  useEffect(() => {
    // logging a review = user opened popup with review visible
    if (review.length) review.forEach((c) => void logReview(c.id));
  }, [review]);

  const openLibrary = () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL('library.html') });
    window.close();
  };

  const searchInLibrary = () => {
    const q = encodeURIComponent(query.trim());
    void chrome.tabs.create({ url: chrome.runtime.getURL(`library.html?q=${q}`) });
    window.close();
  };

  const shown = query.trim() ? results : recent;

  return (
    <div className="popup">
      <div className="popup-head">
        <div className="popup-logo">Mark<em>let</em></div>
        <button className="btn btn-sm" onClick={openLibrary}>{t.openLibrary}</button>
      </div>
      <input
        className="input"
        placeholder={t.quickSearch}
        title={t.searchFilters}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoFocus
      />
      <div className="popup-section-title">
        <span>{query.trim() ? `${results.length}` : t.recent}</span>
      </div>
      {shown.length === 0 && (
        <div className="empty-state">{query.trim() ? t.noResults : t.empty}</div>
      )}
      {shown.map((c) => (
        <div className="card" key={c.id}>
          <div className="clip-quote">{markHits(c.quote, query)}</div>
          {c.note && <div className="clip-note">{markHits(c.note, query)}</div>}
          <ClipMeta clip={c} t={t} />
        </div>
      ))}
      {query.trim() && results.length > 0 && (
        <button className="btn btn-sm popup-all" onClick={searchInLibrary}>{t.searchInLibrary}</button>
      )}
      {settings.dailyReview && !query.trim() && review.length > 0 && (
        <>
          <div className="popup-section-title">
            <span>{t.dailyReview}</span>
            <button className="btn btn-sm" onClick={() => setShuffle((s) => s + 1)}>{t.refresh}</button>
          </div>
          {review.map((c) => (
            <div className="card" key={`rv-${c.id}`}>
              <div className="clip-quote">{c.quote}</div>
              {c.note && <div className="clip-note">{c.note}</div>}
              <ClipMeta clip={c} t={t} />
            </div>
          ))}
        </>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Popup />);
