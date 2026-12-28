import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import type { Clip, Collection, SyncSettings, SyncStatus, SyncHistoryEntry, SnapshotMeta, RestoreRecord } from '../lib/types';
import {
  listActive, listTrash, softDelete, restoreClip, updateClip, setPinned, bulkUpdateClips,
  softDeleteMany, restoreMany, mergeClips, undoMerge,
  exportBundle, importBundle, purgeOldTrash, TRASH_RETENTION_DAYS,
  deleteClipForever, emptyTrash as purgeAllTrash,
  listCollections, createCollection, renameCollection, deleteCollection,
  dailyPick, daySeed,
} from '../lib/db';
import type { MergeSnapshot } from '../lib/db';
import { SearchIndex } from '../lib/search';
import { findDuplicateGroups, duplicateClipIds, previewMerge } from '../lib/duplicates';
import type { DuplicateGroup } from '../lib/duplicates';
import { setSettings } from '../lib/settings';
import { textFragmentUrl } from '../lib/url';
import { parseTagInput } from '../lib/tags';
import { countByCollection, orderCollections, type CollectionSort } from '../lib/collections';
import {
  clipToMarkdown,
  clipsToMarkdown,
  clipsToMarkdownFiles,
  downloadBytes,
  downloadText,
  bundleFilename,
  markdownFilename,
  markdownFilenameFor,
  parseBundle,
  vaultFilename,
} from '../lib/export';
import { createZip } from '../lib/zip';
import { parseBookmarksHtml, bookmarkToClip } from '../lib/bookmarks';
import { clipsToCitations } from '../lib/cite';
import { seedDemoCards } from '../lib/demo';
import {
  originPattern, listConflicts, resolveConflict, listCollectionConflicts, resolveCollectionConflict,
  listSyncHistory,
} from '../lib/sync';
import type { SyncConflict, ConflictAction, CollectionConflict, CollectionConflictAction } from '../lib/sync';
import {
  listSnapshots, previewSnapshot, restoreSnapshot, undoLastRestore, getLastRestore,
} from '../lib/snapshots';
import type { RestorePreview } from '../lib/snapshots';
import { useSettings, ClipMeta, markHits, dateLabel, dateHeading, timeLabel, useToast, fmt, hitSnippetInfo } from '../ui/common';
import type { ShowToast } from '../ui/common';
import { onDataChanged } from '../lib/bus';
import type { Dict } from '../lib/i18n';

type View = 'workbench' | 'wall' | 'trash' | 'settings';

// ---------- card ----------

function ClipCard({ clip, t, query, trash, collections, onChanged, showToast, selecting, selected, onToggleSelect }: {
  clip: Clip; t: Dict; query: string; trash?: boolean;
  collections: Collection[];
  onChanged: () => void; showToast: ShowToast;
  selecting?: boolean; selected?: boolean; onToggleSelect?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [note, setNote] = useState(clip.note);
  const [tags, setTags] = useState(clip.tags.join(', '));
  const [quote, setQuote] = useState(clip.quote);
  const [sourceTitle, setSourceTitle] = useState(clip.source.title);
  const [sourceUrl, setSourceUrl] = useState(clip.source.pageUrl || clip.source.url);
  const [sourceSite, setSourceSite] = useState(clip.source.siteName ?? '');
  const [sourceOpen, setSourceOpen] = useState(false);
  const bodyHit = useMemo(
    () => (query.trim() && clip.pageContent ? hitSnippetInfo(clip.pageContent, query) : null),
    [clip.pageContent, query],
  );

  const resetDraft = () => {
    setNote(clip.note);
    setTags(clip.tags.join(', '));
    setQuote(clip.quote);
    setSourceTitle(clip.source.title);
    setSourceUrl(clip.source.pageUrl || clip.source.url);
    setSourceSite(clip.source.siteName ?? '');
  };

  const tagList = parseTagInput(tags);
  const trimmedQuote = quote.trim();
  const trimmedUrl = sourceUrl.trim();
  const changed =
    trimmedQuote !== clip.quote ||
    note.trim() !== clip.note ||
    tags !== clip.tags.join(', ') ||
    sourceTitle.trim() !== (clip.source.title ?? '') ||
    trimmedUrl !== (clip.source.pageUrl || clip.source.url) ||
    sourceSite.trim() !== (clip.source.siteName ?? '');
  const canSave = !!trimmedQuote && changed;

  const saveEdit = async () => {
    if (!trimmedQuote) return;
    if (trimmedUrl) {
      try {
        const parsed = new URL(trimmedUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('protocol');
      } catch { showToast(t.invalidUrl); return; }
    }
    const source = { ...clip.source };
    source.title = sourceTitle.trim();
    if (trimmedUrl && trimmedUrl !== (clip.source.pageUrl || clip.source.url)) {
      source.url = trimmedUrl;
      if (clip.source.pageUrl) source.pageUrl = trimmedUrl;
      if (clip.source.canonicalUrl) source.canonicalUrl = trimmedUrl;
    }
    if (sourceSite.trim()) source.siteName = sourceSite.trim();
    else delete source.siteName;
    await updateClip(clip.id, {
      note: note.trim(),
      tags: tagList,
      quote: trimmedQuote,
      source,
    });
    setEditing(false);
    onChanged();
  };

  const copy = async () => {
    // Same text as the single-card export, so a paste into a note editor keeps
    // the front matter, the tags and the source link.
    await navigator.clipboard.writeText(clipToMarkdown(clip));
    showToast(t.copied);
  };

  const collectionName = clip.collectionId
    ? collections.find((c) => c.id === clip.collectionId)?.name
    : undefined;

  return (
    <div
      id={`clip-${clip.id}`}
      className={`card${selecting ? ' selecting' : ''}${selected ? ' selected' : ''}`}
      onClick={(e) => {
        if (!selecting || !onToggleSelect) return;
        if ((e.target as HTMLElement).closest('button,select,a,input,textarea,summary,label')) return;
        onToggleSelect();
      }}
    >
      {selecting && (
        <label className="select-box" onClick={(e) => e.stopPropagation()}>
          <input type="checkbox" checked={!!selected} onChange={() => onToggleSelect?.()} aria-label={t.selectMode} />
        </label>
      )}
      {clip.kind === 'image' && clip.imageUrl && (
        <a href={clip.imageUrl} target="_blank" rel="noopener noreferrer" title={t.openImage}>
          <img className="clip-image" src={clip.imageUrl} alt={clip.quote} loading="lazy"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
        </a>
      )}
      {editing ? (
        <div className="edit-area">
          <label className="edit-label">{t.editQuote}</label>
          <textarea className="input edit-quote" value={quote} onChange={(e) => setQuote(e.target.value)}
            rows={3} />
          <label className="edit-label">{t.note}</label>
          <textarea className="input" value={note} placeholder={t.notePlaceholder}
            onChange={(e) => setNote(e.target.value)} />
          <input className="input" style={{ marginTop: 6 }} value={tags} placeholder={t.tagsPlaceholder}
            onChange={(e) => setTags(e.target.value)} />
          <details className="source-edit" open={sourceOpen} onToggle={(e) => setSourceOpen((e.target as HTMLDetailsElement).open)}>
            <summary>{t.sourceSection}</summary>
            <label className="edit-label">{t.sourceTitle}</label>
            <input className="input" value={sourceTitle} onChange={(e) => setSourceTitle(e.target.value)} />
            <label className="edit-label">{t.sourceUrl}</label>
            <input className="input" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
            <label className="edit-label">{t.sourceSite}</label>
            <input className="input" value={sourceSite} onChange={(e) => setSourceSite(e.target.value)} />
          </details>
          <div style={{ display: 'flex', gap: 6, marginTop: 8, justifyContent: 'flex-end', alignItems: 'center' }}>
            {!changed && <span className="settings-note" style={{ marginRight: 'auto' }}>{t.noChanges}</span>}
            <button className="btn btn-sm" onClick={() => { resetDraft(); setEditing(false); }}>{t.cancel}</button>
            <button className="btn btn-sm btn-primary" disabled={!canSave} onClick={() => void saveEdit()}>{t.saveChanges}</button>
          </div>
        </div>
      ) : (
        <>
          <div className={clip.quote ? 'clip-quote' : 'clip-quote clip-quote-empty'}>
            {clip.kind === 'page' && <span className="kind-badge">{t.pageCard}</span>}
            {clip.kind === 'image' && <span className="kind-badge">{t.imageCard}</span>}
            {clip.quote
              ? markHits(clip.quote, query)
              : <span className="clip-title-lead">{markHits(clip.source.title, query)}</span>}
          </div>
          {clip.kind === 'page' && clip.pageContent && (
            <div className="page-content-wrap">
              {bodyHit && !expanded && (
                <a className="page-snippet" target="_blank" rel="noopener noreferrer"
                  href={textFragmentUrl(clip.source.pageUrl || clip.source.url, bodyHit.match, bodyHit.prefix, bodyHit.suffix)}
                  title={t.locateInPage}>
                  <span className="page-snippet-text">{markHits(bodyHit.snippet, query)}</span>
                  <span className="page-snippet-go">
                    {bodyHit.count > 1 ? fmt(t.hitCount, { n: bodyHit.count }) : t.locateInPage} ↗
                  </span>
                </a>
              )}
              <button className="btn btn-sm" onClick={() => setExpanded(!expanded)}>
                {expanded ? t.hideContent : t.showContent}
              </button>
              {expanded && <div className="page-content">{markHits(clip.pageContent, query)}</div>}
            </div>
          )}
          {clip.note && <div className="clip-note">{markHits(clip.note, query)}</div>}
          <ClipMeta clip={clip} t={t} />
          {clip.pinnedAt && !trash && (
            <div className="clip-meta"><span className="tag-chip active">{t.pinned}</span></div>
          )}
          {collectionName && (
            <div className="clip-meta"><span className="tag-chip active">{collectionName}</span></div>
          )}
          {trash && clip.deletedAt && (
            <div className="clip-meta">
              <span>{fmt(t.deletedDaysLeft, { n: Math.max(0, TRASH_RETENTION_DAYS - Math.floor((Date.now() - clip.deletedAt) / 86400000)) })}</span>
            </div>
          )}
        </>
      )}
      {!editing && !selecting && (
        <div className="card-actions">
          {trash ? (
            <>
              <button className="btn btn-sm" onClick={async () => { await restoreClip(clip.id); onChanged(); }}>{t.restore}</button>
              <button className="btn btn-sm btn-danger" onClick={async () => {
                if (confirm(t.confirmDelete)) { await deleteClipForever(clip.id); onChanged(); }
              }}>{t.deleteForever}</button>
            </>
          ) : (
            <>
              <button className="btn btn-sm" onClick={() => { resetDraft(); setEditing(true); }}>{t.edit}</button>
              <button className="btn btn-sm" onClick={copy}>{t.copyMarkdown}</button>
              <button className="btn btn-sm" onClick={async () => { await setPinned(clip.id, !clip.pinnedAt); onChanged(); }}>
                {clip.pinnedAt ? t.unpin : t.pin}
              </button>
              <select className="btn btn-sm" value={clip.collectionId ?? ''}
                title={t.moveTo}
                onChange={async (e) => {
                  const v = e.target.value;
                  if (v === '__new__') {
                    const name = prompt(t.collectionName)?.trim();
                    if (!name) return;
                    const created = await createCollection(name);
                    await updateClip(clip.id, { collectionId: created.id });
                  } else {
                    await updateClip(clip.id, { collectionId: v === '__none__' || v === '' ? undefined : v });
                  }
                  onChanged();
                }}>
                <option value="" disabled>{t.moveTo}…</option>
                {clip.collectionId && <option value="__none__">{t.noCollection}</option>}
                {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                <option value="__new__">＋ {t.newCollection}</option>
              </select>
              <button className="btn btn-sm btn-danger" onClick={async () => {
                await softDelete(clip.id);
                showToast(t.undo, {
                  label: t.undoAction,
                  onClick: () => { void restoreClip(clip.id).then(onChanged); },
                });
                onChanged();
              }}>{t.delete}</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- settings view ----------

function SettingsView({ t, collections, counts, onChanged, onOpenCollection }: {
  t: Dict;
  collections: Collection[];
  counts: Map<string, number>;
  onChanged: () => void;
  onOpenCollection: (id: string) => void;
}) {
  const [settings] = useSettings();
  const [toast, showToast] = useToast();
  const [newName, setNewName] = useState('');
  // A collection with nothing in it is a leftover, not something to work in,
  // so the default order puts the fuller ones first.
  const [colSort, setColSort] = useState<CollectionSort>('count');
  const sortedCollections = useMemo(
    () => orderCollections(collections, counts, colSort),
    [collections, colSort, counts],
  );
  const [sync, setSync] = useState<SyncSettings>(settings.sync);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({});
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [collectionConflicts, setCollectionConflicts] = useState<CollectionConflict[]>([]);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [history, setHistory] = useState<SyncHistoryEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<SnapshotMeta[]>([]);
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [restorePreview, setRestorePreview] = useState<RestorePreview | null>(null);
  const [lastRestore, setLastRestore] = useState<RestoreRecord | null>(null);
  const [restoring, setRestoring] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const bookmarkRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setSync(settings.sync); }, [settings.sync]);

  const refreshStatus = useCallback(async () => {
    const r = await chrome.runtime.sendMessage({ type: 'get-sync-status' });
    if (r?.ok) setSyncStatus(r.status as SyncStatus);
    const [clipConflicts, colConflicts, hist, snaps, restore] = await Promise.all([
      listConflicts(), listCollectionConflicts(), listSyncHistory(), listSnapshots(), getLastRestore(),
    ]);
    setConflicts(clipConflicts);
    setCollectionConflicts(colConflicts);
    setHistory(hist);
    setSnapshots(snaps);
    setLastRestore(restore);
  }, []);

  useEffect(() => {
    void refreshStatus();
    const timer = setInterval(() => { void refreshStatus(); }, 3000);
    return () => clearInterval(timer);
  }, [refreshStatus]);

  const saveSync = async (patch: Partial<SyncSettings>) => {
    const next = { ...sync, ...patch };
    setSync(next);
    await setSettings({ sync: patch });
  };

  const ensurePermission = async (url: string): Promise<boolean> => {
    const pattern = originPattern(url);
    try {
      // Already granted (common case after the first time): no prompt needed.
      if (await chrome.permissions.contains({ origins: [pattern] })) return true;
      const ask = chrome.permissions.request({ origins: [pattern] });
      const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 60_000));
      return await Promise.race([ask, timeout]);
    } catch {
      return false;
    }
  };

  const errText = (code?: string) =>
    code === 'auth' ? t.syncErrAuth
      : code === 'permission' ? t.syncErrPermission
        : code === 'network' ? t.syncErrNetwork
          : code === 'format' ? t.syncErrFormat
            : code === 'http' ? t.syncErrHttp
              : code === 'config' ? t.syncErrConfig
                : code === 'busy' ? t.syncErrBusy
                  : (code ?? '');

  const doSyncNow = async () => {
    if (!sync.url.trim() || !sync.username.trim() || !sync.password) {
      showToast(t.syncNeedConfig);
      return;
    }
    if (!(await ensurePermission(sync.url))) { showToast(t.syncPermissionDenied); return; }
    const r = await chrome.runtime.sendMessage({ type: 'sync-now' });
    if (r?.ok) {
      const done = fmt(t.syncDone, { a: r.result.added, b: r.result.updated, c: r.result.total });
      showToast(r.result.conflicts
        ? `${done} · ${fmt(t.conflictCount, { n: r.result.conflicts })}`
        : done);
      onChanged();
    } else {
      showToast(fmt(t.syncFailed, { e: errText(r?.error?.code) }));
    }
    await refreshStatus();
  };

  const toggleSync = async (on: boolean) => {
    if (on) {
      if (!sync.url.trim() || !sync.username.trim() || !sync.password) {
        showToast(t.syncNeedConfig);
        return;
      }
      if (!(await ensurePermission(sync.url))) { showToast(t.syncPermissionDenied); return; }
    }
    await saveSync({ enabled: on });
    if (on) await doSyncNow();
  };

  const resolve = async (clipId: string, action: ConflictAction) => {
    await resolveConflict(clipId, action);
    const [left, leftCols] = await Promise.all([listConflicts(), listCollectionConflicts()]);
    setConflicts(left);
    setCollectionConflicts(leftCols);
    if (!left.length && !leftCols.length) setConflictOpen(false);
    onChanged();
    showToast(t.conflictResolved);
    if (sync.enabled) {
      await chrome.runtime.sendMessage({ type: 'sync-now' });
      await refreshStatus();
    }
  };

  const resolveCollection = async (collectionId: string, action: CollectionConflictAction) => {
    await resolveCollectionConflict(collectionId, action);
    const [left, leftCols] = await Promise.all([listConflicts(), listCollectionConflicts()]);
    setConflicts(left);
    setCollectionConflicts(leftCols);
    if (!left.length && !leftCols.length) setConflictOpen(false);
    onChanged();
    showToast(t.conflictResolved);
    if (sync.enabled) {
      await chrome.runtime.sendMessage({ type: 'sync-now' });
      await refreshStatus();
    }
  };

  const openSnapshot = async (meta: SnapshotMeta) => {
    const preview = await previewSnapshot(meta.id);
    if (preview) setRestorePreview(preview);
  };

  const doRestore = async () => {
    if (!restorePreview || restoring) return;
    if (!confirm(t.snapshotConfirm)) return;
    setRestoring(true);
    try {
      const result = await restoreSnapshot(restorePreview.snapshot.id);
      if (!result) { showToast(t.snapshotFailed); return; }
      setRestorePreview(null);
      setSnapshotOpen(false);
      onChanged();
      await refreshStatus();
      showToast(t.snapshotRestored, {
        label: t.snapshotUndo,
        onClick: async () => {
          const ok = await undoLastRestore();
          if (ok) {
            onChanged();
            await refreshStatus();
            showToast(t.snapshotUndone);
          }
        },
      });
    } catch {
      showToast(t.snapshotFailed);
    } finally {
      setRestoring(false);
    }
  };

  const undoRestore = async () => {
    const ok = await undoLastRestore();
    if (ok) {
      onChanged();
      await refreshStatus();
      showToast(t.snapshotUndone);
    }
  };

  const syncLine = syncStatus.running
    ? t.syncRunning
    : syncStatus.lastError
      ? fmt(t.syncFailed, { e: errText(syncStatus.lastError) })
      : syncStatus.lastSyncAt
        ? `${fmt(t.syncLastAt, { d: new Date(syncStatus.lastSyncAt).toLocaleString() })} · ${fmt(t.syncStats, {
          a: syncStatus.added ?? 0, b: syncStatus.updated ?? 0, c: syncStatus.total ?? 0,
        })}`
        : t.syncNever;
  const last = history[0];
  const totalConflicts = conflicts.length + collectionConflicts.length;

  const doExportJson = async () => {
    const bundle = await exportBundle();
    downloadText(bundleFilename(), JSON.stringify(bundle, null, 2), 'application/json');
  };
  const doExportMd = async () => {
    const clips = await listActive();
    downloadText(markdownFilename(), clipsToMarkdown(clips), 'text/markdown');
  };
  const doExportVault = async () => {
    const clips = await listActive();
    if (!clips.length) return;
    downloadBytes(vaultFilename(), createZip(clipsToMarkdownFiles(clips)), 'application/zip');
  };
  const doExportCite = async (style: 'gbt7714' | 'apa') => {
    const clips = await listActive();
    downloadText(`marklet-citations-${style}.txt`, clipsToCitations(clips, style), 'text/plain');
  };
  const doImportBookmarks = async (file: File) => {
    const entries = parseBookmarksHtml(await file.text());
    const active = await listActive();
    const existing = new Set(active.map((c) => c.source.url));
    const fresh = entries.filter((e) => !existing.has(e.url));
    if (!fresh.length) { showToast(t.importEmpty); return; }
    // A bookmark folder is a collection; reuse one that already carries the name.
    const byName = new Map((await listCollections()).map((c) => [c.name, c.id] as const));
    const collectionFor = async (name?: string) => {
      if (!name) return undefined;
      const hit = byName.get(name);
      if (hit) return hit;
      const created = await createCollection(name);
      byName.set(name, created.id);
      return created.id;
    };
    // Older links keep older timestamps so the timeline reads in bookmark order.
    const base = Date.now() - fresh.length * 1000;
    const clips: Clip[] = [];
    for (const [i, e] of fresh.entries()) {
      clips.push(bookmarkToClip(e, base + i * 1000, await collectionFor(e.folder)));
    }
    const r = await importBundle({ app: 'marklet', version: 2, exportedAt: Date.now(), clips });
    showToast(fmt(t.importDone, { a: r.added, b: r.updated }));
    onChanged();
  };
  const doImport = async (file: File) => {
    const bundle = parseBundle(await file.text());
    if (!bundle) { showToast(t.importInvalid); return; }
    const r = await importBundle(bundle);
    showToast(fmt(t.importDone, { a: r.added, b: r.updated }));
    onChanged();
  };

  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="settings-row"><label>{label}</label>{children}</div>
  );
  const Toggle = ({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) => (
    <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
  );
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

  return (
    <div className="settings-panel">
      {toast}
      <div className="card">
        <Row label={t.theme}>
          <select className="input" style={{ width: 140 }} value={settings.theme}
            onChange={(e) => void setSettings({ theme: e.target.value as any })}>
            <option value="system">{t.themeSystem}</option>
            <option value="light">{t.themeLight}</option>
            <option value="dark">{t.themeDark}</option>
          </select>
        </Row>
        <Row label={t.language}>
          <select className="input" style={{ width: 140 }} value={settings.lang}
            onChange={(e) => void setSettings({ lang: e.target.value as any })}>
            <option value="auto">{t.langAuto}</option>
            <option value="zh">中文</option>
            <option value="en">English</option>
          </select>
        </Row>
        <Row label={t.floatButton}>
          <Toggle value={settings.floatButton} onChange={(v) => void setSettings({ floatButton: v })} />
        </Row>
        <Row label={t.dailyReviewSetting}>
          <Toggle value={settings.dailyReview} onChange={(v) => void setSettings({ dailyReview: v })} />
        </Row>
        <Row label={t.adaptiveNote}>
          <Toggle value={settings.adaptiveNote} onChange={(v) => void setSettings({ adaptiveNote: v })} />
        </Row>
      </div>

      <div className="card">
        <div className="collection-head">
          <div className="popup-section-title" style={{ margin: 0 }}><span>{t.collections}</span></div>
          {collections.length > 1 && (
            <select className="input" style={{ width: 'auto' }} value={colSort}
              aria-label={t.collectionSort} title={t.collectionSort}
              onChange={(e) => setColSort(e.target.value as CollectionSort)}>
              <option value="count">{t.sortByCount}</option>
              <option value="name">{t.sortByName}</option>
            </select>
          )}
        </div>
        {collections.length === 0 && <p className="settings-hint">{t.collectionEmpty}</p>}
        {sortedCollections.map((c) => (
          <div className="settings-row" key={c.id}>
            <label>
              {c.name}
              <span className="collection-count">{fmt(t.collectionCount, { n: counts.get(c.id) ?? 0 })}</span>
            </label>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-sm" onClick={() => onOpenCollection(c.id)}>{t.collectionView}</button>
              <button className="btn btn-sm" onClick={async () => {
                const name = prompt(t.collectionName, c.name);
                if (name?.trim()) { await renameCollection(c.id, name); onChanged(); }
              }}>{t.rename}</button>
              <button className="btn btn-sm btn-danger" onClick={async () => {
                const n = counts.get(c.id) ?? 0;
                const ask = n > 0
                  ? fmt(t.confirmDeleteCollectionWithCards, { name: c.name, n })
                  : t.confirmDeleteCollection;
                if (confirm(ask)) { await deleteCollection(c.id); onChanged(); }
              }}>{t.delete}</button>
            </div>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <input className="input" placeholder={t.collectionName} value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={async (e) => {
              if (e.key === 'Enter' && newName.trim()) {
                await createCollection(newName); setNewName(''); onChanged();
              }
            }} />
          <button className="btn btn-primary" style={{ flex: '0 0 auto', whiteSpace: 'nowrap' }} onClick={async () => {
            if (newName.trim()) { await createCollection(newName); setNewName(''); onChanged(); }
          }}>{t.newCollection}</button>
        </div>
      </div>

      <div className="card">
        <div className="popup-section-title" style={{ margin: '0 0 8px' }}><span>{t.syncSection}</span></div>
        <Row label={t.syncEnable}>
          <Toggle value={sync.enabled} onChange={(v) => void toggleSync(v)} />
        </Row>
        <div className="settings-row settings-row-wide">
          <label>{t.syncServer}</label>
          <input className="input" placeholder="https://dav.jianguoyun.com/dav/" value={sync.url}
            onChange={(e) => setSync({ ...sync, url: e.target.value })}
            onBlur={(e) => void saveSync({ url: e.target.value.trim() })} />
        </div>
        <div className="settings-row settings-row-wide">
          <label>{t.syncAccount}</label>
          <input className="input" autoComplete="username" value={sync.username}
            onChange={(e) => setSync({ ...sync, username: e.target.value })}
            onBlur={(e) => void saveSync({ username: e.target.value.trim() })} />
        </div>
        <div className="settings-row settings-row-wide">
          <label>{t.syncPassword}</label>
          <input className="input" type="password" autoComplete="current-password" value={sync.password ?? ''}
            onChange={(e) => setSync({ ...sync, password: e.target.value })}
            onBlur={(e) => void saveSync({ password: e.target.value })} />
        </div>
        <Row label={t.syncFolder}>
          <input className="input" style={{ width: 140 }} value={sync.folder}
            onChange={(e) => setSync({ ...sync, folder: e.target.value })}
            onBlur={(e) => void saveSync({ folder: e.target.value.trim() || 'marklet' })} />
        </Row>
        <Row label={t.syncInterval}>
          <select className="input" style={{ width: 140 }} value={sync.intervalMinutes}
            onChange={(e) => void saveSync({ intervalMinutes: Number(e.target.value) })}>
            <option value={5}>5</option>
            <option value={15}>15</option>
            <option value={30}>30</option>
            <option value={60}>60</option>
          </select>
        </Row>
        <div className="sync-actions">
          <button className="btn btn-primary" onClick={() => void doSyncNow()} disabled={syncStatus.running}>
            {syncStatus.running ? t.syncRunning : t.syncNow}
          </button>
          <button className="btn btn-sm" onClick={() => setHistoryOpen(true)}>{t.syncHistory}</button>
          <button className="btn btn-sm" onClick={() => { setRestorePreview(null); setSnapshotOpen(true); }}>
            {t.syncSnapshotEntry}
          </button>
        </div>
        <div className="sync-status-line">
          <span className="settings-note" style={{ margin: 0 }}>{syncLine}</span>
          {last && <button className="linklike" onClick={() => setHistoryOpen(true)}>{t.syncDetails}</button>}
        </div>
        {last && (
          <div className="sync-last-detail">
            <span>{t.syncLastDetail}</span>
            <span>{last.ok ? t.syncHistoryOk : t.syncHistoryFailed}</span>
            <span>{fmt(t.syncStats, { a: last.added, b: last.updated, c: last.total })}</span>
            <span>{last.durationMs ?? 0} ms</span>
            {last.snapshotId && <span>{t.snapshotDaily}</span>}
          </div>
        )}
        {syncStatus.lastSnapshotError && (
          <p className="settings-note sync-warn">
            {fmt(t.syncSnapshotError, { e: syncStatus.lastSnapshotError })}
          </p>
        )}
        {lastRestore && (
          <div className="sync-restore-banner">
            <span>{fmt(t.snapshotLastRestore, { d: new Date(lastRestore.at).toLocaleString() })}</span>
            <button className="btn btn-sm" onClick={() => void undoRestore()}>{t.snapshotUndo}</button>
          </div>
        )}
        {totalConflicts > 0 && (
          <div className="conflict-banner">
            <span>{fmt(t.conflictCount, { n: totalConflicts })}</span>
            <button className="btn btn-sm" onClick={() => setConflictOpen(true)}>{t.conflictReview}</button>
          </div>
        )}
        <p className="settings-note">{t.syncJianguoHint}</p>
        <p className="settings-note">{t.syncCredentialNote}</p>
      </div>

      <div className="card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn" onClick={doExportJson}>{t.exportJson}</button>
        <button className="btn" onClick={doExportMd}>{t.exportMd}</button>
        <button className="btn" onClick={doExportVault}>{t.exportVault}</button>
        <button className="btn" onClick={() => doExportCite('gbt7714')}>{t.exportCiteGbt}</button>
        <button className="btn" onClick={() => doExportCite('apa')}>{t.exportCiteApa}</button>
        <button className="btn" onClick={() => fileRef.current?.click()}>{t.importJson}</button>
        <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = ''; }} />
        <button className="btn" onClick={() => bookmarkRef.current?.click()}>{t.importBookmarks}</button>
        <input ref={bookmarkRef} type="file" accept=".html,.htm,text/html" style={{ display: 'none' }}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void doImportBookmarks(f); e.target.value = ''; }} />
      </div>
      <p className="settings-note">
        {t.privacyNote} · Marklet v{chrome.runtime.getManifest().version} ·{' '}
        <button className="linklike" onClick={() => void chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') })}>
          {t.guide}
        </button>
      </p>

      {conflictOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true"
          onClick={(e) => { if (e.target === e.currentTarget) setConflictOpen(false); }}>
          <div className="modal">
            <div className="modal-head">
              <strong>{t.conflictTitle}</strong>
              <button className="btn btn-sm" onClick={() => setConflictOpen(false)}>{t.close}</button>
            </div>
            <p className="settings-note" style={{ padding: '0 18px 10px' }}>{t.conflictHint}</p>
            <div className="modal-body">
              {conflicts.length === 0 && collectionConflicts.length === 0 && <p className="settings-note">{t.empty}</p>}
              {collectionConflicts.length > 0 && (
                <div className="conflict-section-title">{t.conflictCollection}</div>
              )}
              {collectionConflicts.map((c) => {
                const localDeleted = c.local.deletedAt !== undefined;
                const remoteDeleted = c.remote.deletedAt !== undefined;
                return (
                  <div className="conflict-item" key={c.collectionId}>
                    <div className="conflict-meta">{t.conflictCollectionHint}</div>
                    <div className="conflict-diff">
                      <div className="conflict-side">
                        <div className="conflict-side-head">
                          {t.conflictLocal}{localDeleted ? ` · ${t.conflictCollectionDeleted}` : ''}
                        </div>
                        <div>{localDeleted ? t.conflictCollectionDeleted : c.local.name}</div>
                      </div>
                      <div className="conflict-side">
                        <div className="conflict-side-head">
                          {t.conflictRemote}{remoteDeleted ? ` · ${t.conflictCollectionDeleted}` : ''}
                        </div>
                        <div>{remoteDeleted ? t.conflictCollectionDeleted : c.remote.name}</div>
                      </div>
                    </div>
                    <div className="conflict-actions">
                      <button className="btn btn-sm" onClick={() => void resolveCollection(c.collectionId, 'local')}>
                        {t.conflictKeepLocal}
                      </button>
                      <button className="btn btn-sm" onClick={() => void resolveCollection(c.collectionId, 'remote')}>
                        {t.conflictKeepRemote}
                      </button>
                    </div>
                  </div>
                );
              })}
              {conflicts.map((c) => {
                const localDeleted = c.local.deletedAt !== undefined;
                const remoteDeleted = c.remote.deletedAt !== undefined;
                const anyDeleted = localDeleted || remoteDeleted;
                const title = c.local.source?.title || c.remote.source?.title || c.local.source?.url || '';
                return (
                  <div className="conflict-item" key={c.clipId}>
                    <div className="conflict-meta">{cut(title, 80)}</div>
                    <div className="conflict-quote">{cut(c.local.quote || c.remote.quote, 160)}</div>
                    <div className="conflict-diff">
                      <div className="conflict-side">
                        <div className="conflict-side-head">
                          {t.conflictLocal}{localDeleted ? ` · ${t.conflictDeleted}` : ''}
                        </div>
                        <div>{localDeleted ? t.conflictDeleted : (c.local.note || t.conflictNoNote)}</div>
                      </div>
                      <div className="conflict-side">
                        <div className="conflict-side-head">
                          {t.conflictRemote}{remoteDeleted ? ` · ${t.conflictDeleted}` : ''}
                        </div>
                        <div>{remoteDeleted ? t.conflictDeleted : (c.remote.note || t.conflictNoNote)}</div>
                      </div>
                    </div>
                    <div className="conflict-actions">
                      <button className="btn btn-sm" onClick={() => void resolve(c.clipId, 'local')}>
                        {t.conflictKeepLocal}
                      </button>
                      <button className="btn btn-sm" onClick={() => void resolve(c.clipId, 'remote')}>
                        {t.conflictKeepRemote}
                      </button>
                      {!anyDeleted && (
                        <button className="btn btn-sm" onClick={() => void resolve(c.clipId, 'both')}>
                          {t.conflictKeepBoth}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {historyOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true"
          onClick={(e) => { if (e.target === e.currentTarget) setHistoryOpen(false); }}>
          <div className="modal history-modal">
            <div className="modal-head">
              <strong>{t.syncHistory}</strong>
              <button className="btn btn-sm" onClick={() => setHistoryOpen(false)}>{t.close}</button>
            </div>
            <p className="settings-note" style={{ padding: '0 18px 10px' }}>{t.syncHistoryHint}</p>
            <div className="modal-body">
              {history.length === 0 && <p className="settings-note">{t.syncHistoryEmpty}</p>}
              {history.map((h) => (
                <div className={`history-row ${h.ok ? 'ok' : 'fail'}`} key={h.id}>
                  <div className="history-row-head">
                    <strong>{h.ok ? t.syncHistoryOk : t.syncHistoryFailed}</strong>
                    <span>{new Date(h.at).toLocaleString()}</span>
                  </div>
                  {h.ok ? (
                    <div className="history-row-meta">
                      <span>{fmt(t.syncStats, { a: h.added, b: h.updated, c: h.total })}</span>
                      <span>{h.durationMs ?? 0} ms</span>
                      {h.conflicts > 0 && <span>{fmt(t.conflictCount, { n: h.conflicts })}</span>}
                      {h.snapshotId && <span>{t.snapshotDaily}</span>}
                    </div>
                  ) : (
                    <div className="history-row-meta">
                      <span>{fmt(t.syncFailed, { e: errText(h.error) })}</span>
                      {h.errorDetail && <span>{cut(h.errorDetail, 100)}</span>}
                    </div>
                  )}
                  {h.snapshotError && <div className="history-row-warn">{fmt(t.syncSnapshotError, { e: h.snapshotError })}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {snapshotOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true"
          onClick={(e) => { if (e.target === e.currentTarget) { setSnapshotOpen(false); setRestorePreview(null); } }}>
          <div className="modal snapshot-modal">
            <div className="modal-head">
              <strong>{restorePreview ? t.snapshotPreviewTitle : t.snapshotTitle}</strong>
              <button className="btn btn-sm" onClick={() => { setSnapshotOpen(false); setRestorePreview(null); }}>
                {t.close}
              </button>
            </div>
            <p className="settings-note" style={{ padding: '0 18px 10px' }}>
              {restorePreview ? t.snapshotPreviewHint : t.snapshotHint}
            </p>
            <div className="modal-body">
              {restorePreview ? (
                <div className="snapshot-preview">
                  <div className="snapshot-preview-date">
                    {new Date(restorePreview.snapshot.createdAt).toLocaleString()}
                  </div>
                  <div className="snapshot-diff-stats">
                    <span className="plus">+{restorePreview.diff.added}</span>
                    <span className="tilde">~{restorePreview.diff.updated}</span>
                    <span className="minus">-{restorePreview.diff.removed}</span>
                    <span>{fmt(t.snapshotActive, { n: restorePreview.diff.active })}</span>
                  </div>
                  <div className="snapshot-collection-diff">
                    {fmt(t.snapshotCollections, {
                      a: restorePreview.diff.collectionsAdded,
                      b: restorePreview.diff.collectionsUpdated,
                      c: restorePreview.diff.collectionsRemoved,
                    })}
                  </div>
                  {restorePreview.diff.samples.length > 0 && (
                    <div className="snapshot-samples">
                      {restorePreview.diff.samples.map((item, i) => (
                        <div className="snapshot-sample" key={`${item.type}-${item.id}-${i}`}>
                          <span className={`snapshot-mark ${item.type}`}>
                            {item.type === 'added' ? '+' : item.type === 'updated' ? '~' : '-'}
                          </span>
                          <span>{cut(item.quote, 100)}</span>
                          {item.type === 'collection' && <em>{t.conflictCollection}</em>}
                        </div>
                      ))}
                    </div>
                  )}
                  {restorePreview.diff.added + restorePreview.diff.updated + restorePreview.diff.removed === 0 &&
                    restorePreview.diff.collectionsAdded + restorePreview.diff.collectionsUpdated + restorePreview.diff.collectionsRemoved === 0 && (
                    <p className="settings-note">{t.snapshotNoChanges}</p>
                  )}
                  <div className="snapshot-preview-actions">
                    <button className="btn" onClick={() => setRestorePreview(null)}>{t.cancel}</button>
                    <button className="btn btn-primary" onClick={() => void doRestore()} disabled={restoring}>
                      {restoring ? t.snapshotRestoring : t.snapshotRestore}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {snapshots.length === 0 && <p className="settings-note">{t.snapshotEmpty}</p>}
                  {snapshots.map((snap) => (
                    <div className="snapshot-row" key={snap.id}>
                      <div>
                        <div className="snapshot-row-head">
                          <strong>{snap.reason === 'checkpoint' ? t.snapshotCheckpoint : t.snapshotDaily}</strong>
                          <span>{new Date(snap.createdAt).toLocaleString()}</span>
                        </div>
                        <div className="snapshot-row-meta">
                          <span>{fmt(t.cardsCount, { n: snap.clips })}</span>
                          <span>{fmt(t.collectionsCount, { n: snap.collections })}</span>
                        </div>
                      </div>
                      <button className="btn btn-sm" onClick={() => void openSnapshot(snap)}>{t.snapshotRestore}</button>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DuplicateModal({ groups, t, onClose, onMerge, onMergeAll }: {
  groups: DuplicateGroup[]; t: Dict; onClose: () => void;
  onMerge: (group: DuplicateGroup) => void; onMergeAll: () => void;
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal dup-modal">
        <div className="modal-head">
          <strong>{t.duplicateTitle}</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            {groups.length > 1 && <button className="btn btn-sm" onClick={onMergeAll}>{t.duplicateMergeAll}</button>}
            <button className="btn btn-sm" onClick={onClose}>{t.close}</button>
          </div>
        </div>
        <p className="settings-note" style={{ padding: '0 18px 10px' }}>{t.duplicateHint}</p>
        <div className="modal-body">
          {groups.length === 0 && <p className="settings-note">{t.duplicateNone}</p>}
          {groups.map((group) => {
            const p = previewMerge(group.clips);
            return (
              <div className="dup-group" key={group.key}>
                <div className="dup-quote">{group.clips[0].quote}</div>
                <div className="dup-meta">
                  <span>{group.clips[0].source.siteName || group.clips[0].source.title}</span>
                  <span>{fmt(t.duplicateGroupMeta, { n: p.total, notes: p.notes, tags: p.tags })}</span>
                </div>
                <div className="dup-notes">
                  {group.clips.filter((c) => c.note.trim()).map((c) => (
                    <div className="dup-note" key={c.id}>{c.note}</div>
                  ))}
                </div>
                <div className="dup-actions">
                  <span className="settings-note" style={{ marginRight: 'auto' }}>
                    {group.clips.map((c) => `${dateLabel(c.createdAt)} ${timeLabel(c.createdAt)}`).join(' · ')}
                  </span>
                  <button className="btn btn-sm btn-primary" onClick={() => onMerge(group)}>{t.duplicateMerge}</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------- library root ----------

type Preset = 'all' | 'noNote' | 'recent' | 'duplicates';

function Library() {
  const [, t] = useSettings();
  const [view, setView] = useState<View>('workbench');
  const [clips, setClips] = useState<Clip[]>([]);
  const [trashClips, setTrashClips] = useState<Clip[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get('q') ?? '');
  const [tagFilter, setTagFilter] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [colFilter, setColFilter] = useState('');
  const [preset, setPreset] = useState<Preset>('all');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkTags, setBulkTags] = useState('');
  // Counts drive the collection list and its delete prompt; both need the
  // number that is actually inside, not the number the collection once had.
  const colCounts = useMemo(() => countByCollection(clips), [clips]);
  const [dupOpen, setDupOpen] = useState(false);
  const [revisitSeed, setRevisitSeed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [toast, showToast] = useToast();
  const searchRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    try {
      const [active, trash, cols] = await Promise.all([listActive(), listTrash(), listCollections()]);
      setClips(active);
      setTrashClips(trash);
      setCollections(cols);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const reloadTimer = useRef<number | undefined>(undefined);
  const scheduleReload = useCallback(() => {
    window.clearTimeout(reloadTimer.current);
    reloadTimer.current = window.setTimeout(() => { void reload(); }, 150);
  }, [reload]);

  useEffect(() => {
    void reload();
    void purgeOldTrash().then((n) => { if (n) void reload(); });
    // Data-change broadcasts replace the old 5-second full reload (which rebuilt
    // the search index even when nothing changed). Keep a slow fallback and
    // refresh when the tab becomes visible again.
    const timer = setInterval(() => { void reload(); }, 60_000);
    const off = onDataChanged(scheduleReload);
    const onVisible = () => { if (!document.hidden) scheduleReload(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      off();
      window.clearTimeout(reloadTimer.current);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [reload, scheduleReload]);

  // A card merged or deleted elsewhere should not stay in the selection count.
  useEffect(() => {
    setSelected((prev) => {
      if (!prev.size) return prev;
      const live = new Set(clips.map((c) => c.id));
      const next = new Set([...prev].filter((id) => live.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [clips]);

  const index = useMemo(() => {
    const ix = new SearchIndex();
    ix.build(clips);
    return ix;
  }, [clips]);

  const allTags = useMemo(() => {
    const count = new Map<string, number>();
    clips.forEach((c) => c.tags.forEach((tag) => count.set(tag, (count.get(tag) ?? 0) + 1)));
    return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30);
  }, [clips]);

  const allSites = useMemo(() => {
    const count = new Map<string, number>();
    clips.forEach((c) => {
      const s = c.source.siteName || c.source.url;
      count.set(s, (count.get(s) ?? 0) + 1);
    });
    return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30);
  }, [clips]);

  const duplicateGroups = useMemo(() => findDuplicateGroups(clips), [clips]);
  const duplicateIds = useMemo(() => duplicateClipIds(duplicateGroups), [duplicateGroups]);

  const shown = useMemo(() => {
    let base = query.trim() ? index.search(query, 500).map((h) => h.clip) : clips;
    if (tagFilter) base = base.filter((c) => c.tags.includes(tagFilter));
    if (siteFilter) base = base.filter((c) => (c.source.siteName || c.source.url) === siteFilter);
    if (colFilter === '__none__') base = base.filter((c) => !c.collectionId);
    else if (colFilter) base = base.filter((c) => c.collectionId === colFilter);
    if (preset === 'noNote') base = base.filter((c) => !c.note.trim());
    else if (preset === 'recent') {
      const since = Date.now() - 7 * 86400000;
      base = base.filter((c) => c.createdAt >= since);
    } else if (preset === 'duplicates') base = base.filter((c) => duplicateIds.has(c.id));
    return base;
  }, [clips, query, index, tagFilter, siteFilter, colFilter, preset, duplicateIds]);

  const stats = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return {
      total: clips.length,
      noted: clips.filter((c) => c.note.trim()).length,
      today: clips.filter((c) => c.createdAt >= start.getTime()).length,
      noteRate: clips.length ? Math.round((clips.filter((c) => c.note.trim()).length / clips.length) * 100) : 0,
      duplicateGroups: duplicateGroups.length,
    };
  }, [clips, duplicateGroups]);

  const hasFilters = !!query.trim() || !!tagFilter || !!siteFilter || !!colFilter || preset !== 'all';

  const resetFilters = () => {
    setQuery('');
    setTagFilter('');
    setSiteFilter('');
    setColFilter('');
    setPreset('all');
  };

  const cancelSelection = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = shown.length > 0 && shown.every((c) => selected.has(c.id));
  const selectedClips = clips.filter((c) => selected.has(c.id));
  const selectedGroup = duplicateGroups.find(
    (g) => g.clips.length === selected.size && g.clips.every((c) => selected.has(c.id)),
  );

  const exportSelectedMarkdown = () => {
    if (!selectedClips.length) return;
    // One card selected = one note file with front matter, which is what a vault
    // picks up. Several cards still collapse into the dated digest.
    if (selectedClips.length === 1) {
      const only = selectedClips[0];
      downloadText(markdownFilenameFor(only), clipToMarkdown(only), 'text/markdown');
      return;
    }
    downloadText(markdownFilename(), clipsToMarkdown(selectedClips), 'text/markdown');
  };

  const exportSelectedJson = () => {
    if (!selectedClips.length) return;
    const bundle = {
      app: 'marklet' as const,
      version: 2 as const,
      exportedAt: Date.now(),
      clips: selectedClips,
      collections,
    };
    downloadText(bundleFilename(), JSON.stringify(bundle, null, 2), 'application/json');
  };

  // Selection exists so one edit can reach many cards; tags and the collection
  // are the two edits that come up in batches.
  const bulkApplyTags = async () => {
    const tags = parseTagInput(bulkTags);
    if (!tags.length || !selected.size) return;
    const n = await bulkUpdateClips([...selected], { addTags: tags });
    setBulkTags('');
    await reload();
    showToast(fmt(t.bulkUpdated, { n }));
  };

  const bulkMoveTo = async (target: string) => {
    if (!target || !selected.size) return;
    let collectionId: string | null;
    if (target === '__none__') collectionId = null;
    else if (target === '__new__') {
      const name = prompt(t.collectionName)?.trim();
      if (!name) return;
      collectionId = (await createCollection(name)).id;
    } else collectionId = target;
    const n = await bulkUpdateClips([...selected], { collectionId });
    await reload();
    showToast(fmt(t.bulkUpdated, { n }));
  };

  const bulkSetPinned = async () => {
    if (!selected.size) return;
    const allPinned = selectedClips.length > 0 && selectedClips.every((c) => c.pinnedAt !== undefined);
    const n = await bulkUpdateClips([...selected], { pinned: !allPinned });
    await reload();
    showToast(fmt(t.bulkUpdated, { n }));
  };

  const deleteSelected = async () => {
    if (!selected.size) return;
    const ids = [...selected];
    if (!confirm(fmt(t.confirmBulkDelete, { n: ids.length }))) return;
    await softDeleteMany(ids);
    cancelSelection();
    await reload();
    showToast(fmt(t.bulkDeleted, { n: ids.length }), {
      label: t.undoAction,
      onClick: () => { void restoreMany(ids).then(reload); },
    });
  };

  const handleMerge = async (group: DuplicateGroup) => {
    const snapshot = await mergeClips(group.clips.map((c) => c.id));
    if (!snapshot) { showToast(t.mergeNeedsGroup); return; }
    setDupOpen(false);
    cancelSelection();
    if (duplicateGroups.length <= 1) setPreset('all');
    await reload();
    showToast(fmt(t.merged, { n: snapshot.losers.length + 1 }), {
      label: t.mergeUndo,
      onClick: () => { void undoMerge(snapshot).then(reload); },
    });
  };

  const mergeAll = async () => {
    if (!duplicateGroups.length) return;
    const total = duplicateGroups.reduce((n, g) => n + g.clips.length, 0);
    if (!confirm(fmt(t.confirmMergeAll, { g: duplicateGroups.length, n: total }))) return;
    const snapshots: MergeSnapshot[] = [];
    for (const group of duplicateGroups) {
      const snap = await mergeClips(group.clips.map((c) => c.id));
      if (snap) snapshots.push(snap);
    }
    setDupOpen(false);
    cancelSelection();
    setPreset('all');
    await reload();
    showToast(fmt(t.merged, { n: total }), {
      label: t.mergeUndo,
      onClick: async () => {
        for (const snap of snapshots.reverse()) await undoMerge(snap);
        await reload();
      },
    });
  };

  const emptyTrash = async () => {
    if (!confirm(t.confirmEmptyTrash)) return;
    await purgeAllTrash();
    await reload();
  };

  // group by date for workbench
  const grouped = useMemo(() => {
    if (query.trim() || view !== 'workbench') return null;
    const map = new Map<string, { label: string; clips: Clip[] }>();
    const pinned: Clip[] = [];
    for (const c of shown) {
      if (c.pinnedAt) { pinned.push(c); continue; }
      const key = dateLabel(c.createdAt);
      if (!map.has(key)) map.set(key, { label: dateHeading(c.createdAt, t.today, t.yesterday), clips: [] });
      map.get(key)!.clips.push(c);
    }
    const entries: [string, { label: string; clips: Clip[] }][] = [...map.entries()];
    return pinned.length ? [['__pinned__', { label: t.pinnedGroup, clips: pinned }] as [string, { label: string; clips: Clip[] }], ...entries] : entries;
  }, [shown, query, view, t]);

  // The wall has no headings, so pinned cards simply come first.
  const wallOrder = useMemo(() => {
    const pinned = shown.filter((c) => c.pinnedAt);
    return pinned.length ? [...pinned, ...shown.filter((c) => !c.pinnedAt)] : shown;
  }, [shown]);

  const revisitPool = useMemo(
    () => clips.filter((c) => c.createdAt < Date.now() - 7 * 86400000),
    [clips],
  );
  const revisit = useMemo(
    () => dailyPick(revisitPool, 1, daySeed(revisitSeed))[0],
    [revisitPool, revisitSeed],
  );
  const showRevisit =
    view === 'workbench' && !query.trim() && preset === 'all' &&
    !tagFilter && !siteFilter && !colFilter && !selecting && !!revisit;

  const gotoClip = (id: string) => {
    resetFilters();
    setView('workbench');
    window.setTimeout(() => {
      document.getElementById(`clip-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof HTMLElement ? e.target : null;
      const typing = !!el?.closest('input,textarea,select,[contenteditable="true"]');
      if ((e.key === '/' && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f')) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (e.key === 'Escape') {
        if (dupOpen) { setDupOpen(false); return; }
        if (selecting) { setSelecting(false); setSelected(new Set()); return; }
        if (typing && el?.tagName !== 'INPUT') { el?.blur(); return; }
        if (query) { setQuery(''); return; }
        if (preset !== 'all' || tagFilter || siteFilter || colFilter) {
          setPreset('all'); setTagFilter(''); setSiteFilter(''); setColFilter('');
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dupOpen, selecting, query, preset, tagFilter, siteFilter, colFilter]);

  const cardProps = { t, query, collections, onChanged: reload, showToast };
  const presets: Array<[Preset, string]> = [
    ['all', t.filterAll],
    ['noNote', t.filterNoNote],
    ['recent', t.filterRecent],
    ['duplicates', t.filterDuplicates],
  ];

  return (
    <div className="lib">
      {toast}
      <div className="lib-top">
        <div className="lib-logo">Mark<em>let</em></div>
        <div className="lib-search-wrap">
          <input ref={searchRef} className="input lib-search" placeholder={t.quickSearch}
            aria-label={t.searchHint} title={t.searchFilters} value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') { e.currentTarget.blur(); }
            }} />
          {!query && <span className="search-kbd">/</span>}
        </div>
        <div className="lib-tabs">
          {(['workbench', 'wall', 'trash', 'settings'] as View[]).map((v) => (
            <button key={v} className={`lib-tab ${view === v ? 'active' : ''}`}
              onClick={() => {
                setView(v);
                if (v === 'trash' || v === 'settings') cancelSelection();
              }}>
              {v === 'workbench' ? t.workbench : v === 'wall' ? t.wall : v === 'trash' ? t.trash : t.settings}
            </button>
          ))}
        </div>
      </div>
      <div className="lib-body">
        {(view === 'workbench' || view === 'wall') && (
          <>
            <div className="preset-row">
              {presets.map(([key, label]) => (
                <button key={key} className={`preset-chip ${preset === key ? 'active' : ''}`}
                  onClick={() => setPreset(key)}>
                  {label}
                  {key === 'duplicates' && duplicateGroups.length > 0 ? ` · ${duplicateGroups.length}` : ''}
                </button>
              ))}
              <span className="preset-spacer" />
              {!selecting ? (
                <button className="btn btn-sm" onClick={() => setSelecting(true)}>{t.selectMode}</button>
              ) : (
                <button className="btn btn-sm" onClick={cancelSelection}>{t.cancel}</button>
              )}
              {duplicateGroups.length > 0 && (
                <button className="btn btn-sm" onClick={() => setDupOpen(true)}>{t.duplicateTitle}</button>
              )}
            </div>
            {selecting && (
              <div className="selection-bar">
                <strong>{fmt(t.selectedCount, { n: selected.size })}</strong>
                <button className="btn btn-sm" onClick={() => {
                  if (allSelected) setSelected(new Set());
                  else setSelected(new Set(shown.map((c) => c.id)));
                }}>{allSelected ? t.selectNone : t.selectAll}</button>
                <button className="btn btn-sm" disabled={!selected.size} onClick={exportSelectedMarkdown}>
                  {t.bulkExportMd}
                </button>
                <button className="btn btn-sm" disabled={!selected.size} onClick={exportSelectedJson}>
                  {t.bulkExportJson}
                </button>
                <input className="input" placeholder={t.bulkTagPlaceholder}
                  aria-label={t.bulkTagPlaceholder} value={bulkTags}
                  onChange={(e) => setBulkTags(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') void bulkApplyTags(); }} />
                <button className="btn btn-sm" disabled={!selected.size || !bulkTags.trim()} onClick={() => void bulkApplyTags()}>
                  {t.bulkTagApply}
                </button>
                <select className="btn btn-sm" value="" title={t.bulkMoveTo} disabled={!selected.size}
                  onChange={(e) => void bulkMoveTo(e.target.value)}>
                  <option value="" disabled>{t.bulkMoveTo}…</option>
                  <option value="__none__">{t.noCollection}</option>
                  {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  <option value="__new__">＋ {t.newCollection}</option>
                </select>
                <button className="btn btn-sm" disabled={!selected.size} onClick={() => void bulkSetPinned()}>
                  {selectedClips.length > 0 && selectedClips.every((c) => c.pinnedAt !== undefined) ? t.unpin : t.pin}
                </button>
                {selectedGroup && (
                  <button className="btn btn-sm" onClick={() => void handleMerge(selectedGroup)}>{t.bulkMerge}</button>
                )}
                <button className="btn btn-sm btn-danger" disabled={!selected.size} onClick={() => void deleteSelected()}>
                  {t.bulkDelete}
                </button>
              </div>
            )}
            <div className="lib-filters">
              <select className="input" style={{ width: 'auto' }} value={colFilter} onChange={(e) => setColFilter(e.target.value)}>
                <option value="">{t.allCollections}</option>
                <option value="__none__">{t.noCollection}</option>
                {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select className="input" style={{ width: 'auto' }} value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
                <option value="">{t.allTags}</option>
                {allTags.map(([tag, n]) => <option key={tag} value={tag}>{tag} ({n})</option>)}
              </select>
              <select className="input" style={{ width: 'auto' }} value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)}>
                <option value="">{t.allSites}</option>
                {allSites.map(([s, n]) => <option key={s} value={s}>{s} ({n})</option>)}
              </select>
              <span className="lib-count">{fmt(t.cardsCount, { n: shown.length })}</span>
            </div>
            <div className="lib-stats">
              <span><strong>{stats.total}</strong> {t.statsCards}</span>
              <span><strong>{stats.noted}</strong> {t.statsNoted}</span>
              <span><strong>{stats.noteRate}%</strong> {t.statsNoteRate}</span>
              <span><strong>{stats.today}</strong> {t.statsToday}</span>
              <span><strong>{stats.duplicateGroups}</strong> {t.statsDuplicates}</span>
            </div>
            {showRevisit && revisit && (
              <div className="revisit">
                <div className="revisit-head">
                  <span>{t.todayReview}</span>
                  <button className="revisit-shuffle" onClick={() => setRevisitSeed((s) => s + 1)}>{t.shuffle}</button>
                </div>
                <div className="revisit-quote">{revisit.quote}</div>
                {revisit.note && <div className="revisit-note">{revisit.note}</div>}
                <div className="revisit-foot">
                  <span>{revisit.source.siteName || revisit.source.title} · {dateLabel(revisit.createdAt)}</span>
                  <button className="btn btn-sm" onClick={() => gotoClip(revisit.id)}>{t.openCard}</button>
                </div>
              </div>
            )}
            {loading && !clips.length && (
              <div className="workbench-list">
                {[0, 1, 2].map((i) => <div className="skeleton-card" key={i} />)}
              </div>
            )}
            {loadError && (
              <div className="empty-state">
                <p>{t.loadFailed}</p>
                <button className="btn btn-primary" onClick={() => { setLoading(true); void reload(); }}>{t.retry}</button>
              </div>
            )}
            {!loading && !loadError && shown.length === 0 && (
              <div className="empty-state">
                <p>{hasFilters ? (preset === 'duplicates' ? t.duplicateNone : t.noResults) : t.empty}</p>
                {hasFilters ? (
                  <div className="empty-actions">
                    <button className="btn" onClick={resetFilters}>{t.clearFilters}</button>
                  </div>
                ) : (
                  <div className="empty-actions">
                    <button className="btn btn-primary" onClick={async () => { await seedDemoCards(t); await reload(); }}>
                      {t.welcomeLoadDemo}
                    </button>
                    <button className="btn" onClick={() => void chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') })}>
                      {t.guide}
                    </button>
                  </div>
                )}
              </div>
            )}
            {!loading && !loadError && shown.length > 0 && view === 'wall' && (
              <div className="wall">
                {wallOrder.map((c) => (
                  <ClipCard key={c.id} clip={c} {...cardProps}
                    selecting={selecting} selected={selected.has(c.id)} onToggleSelect={() => toggleSelect(c.id)} />
                ))}
              </div>
            )}
            {!loading && !loadError && shown.length > 0 && view === 'workbench' && (
              <div className="workbench-list">
                {grouped ? grouped.map(([key, group]) => (
                  <div key={key}>
                    <div className="date-divider">{group.label}</div>
                    {group.clips.map((c) => (
                      <div key={c.id} style={{ marginTop: 10 }}>
                        <ClipCard clip={c} {...cardProps}
                          selecting={selecting} selected={selected.has(c.id)} onToggleSelect={() => toggleSelect(c.id)} />
                      </div>
                    ))}
                  </div>
                )) : shown.map((c) => (
                  <ClipCard key={c.id} clip={c} {...cardProps}
                    selecting={selecting} selected={selected.has(c.id)} onToggleSelect={() => toggleSelect(c.id)} />
                ))}
              </div>
            )}
          </>
        )}
        {view === 'trash' && (
          <div className="workbench-list">
            <div className="lib-filters">
              <span className="lib-count">{fmt(t.cardsCount, { n: trashClips.length })}</span>
              {trashClips.length > 0 && <button className="btn btn-sm btn-danger" onClick={() => void emptyTrash()}>{t.emptyTrashBtn}</button>}
            </div>
            {trashClips.length === 0 && <div className="empty-state">{t.emptyTrash}</div>}
            {trashClips.map((c) => <ClipCard key={c.id} clip={c} {...cardProps} trash />)}
          </div>
        )}
        {view === 'settings' && (
          <SettingsView t={t} collections={collections} counts={colCounts} onChanged={reload}
            onOpenCollection={(id) => {
              setColFilter(id);
              setPreset('all');
              setTagFilter('');
              setSiteFilter('');
              setQuery('');
              setView('workbench');
            }} />
        )}
      </div>
      {dupOpen && (
        <DuplicateModal groups={duplicateGroups} t={t} onClose={() => setDupOpen(false)}
          onMerge={(g) => void handleMerge(g)} onMergeAll={() => void mergeAll()} />
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Library />);
