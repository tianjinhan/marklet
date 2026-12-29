export interface TextAnchor {
  /** Exact selected text */
  exact: string;
  /** Up to 32 chars before the selection */
  prefix: string;
  /** Up to 32 chars after the selection */
  suffix: string;
  /** Character offset of the selection within document text */
  textOffset: number;
}

export interface ClipSource {
  /** Canonical/dedupe URL (tracking params removed). */
  url: string;
  /** Actual capture address, hash included; used to bind page highlights. */
  pageUrl?: string;
  /** canonical/og:url when the page declares one. */
  canonicalUrl?: string;
  title: string;
  siteName?: string;
  anchor?: TextAnchor;
  author?: string;
  publishedAt?: number;
}

export type ClipKind = 'text' | 'image' | 'page';

export interface Clip {
  id: string;
  kind: ClipKind;
  quote: string;
  note: string;
  tags: string[];
  /** kind === 'image': original image URL */
  imageUrl?: string;
  /** kind === 'page': extracted article plain text */
  pageContent?: string;
  collectionId?: string;
  source: ClipSource;
  createdAt: number;
  updatedAt: number;
  /** Pinned cards sort above the timeline and feed the daily recall first. */
  pinnedAt?: number;
  /** Soft-delete tombstone; undefined = active */
  deletedAt?: number;
}

export interface Collection {
  id: string;
  name: string;
  createdAt: number;
  /** Last rename; used by sync merge (legacy rows fall back to createdAt) */
  updatedAt?: number;
  /** Soft-delete tombstone so a deleted collection does not come back from sync */
  deletedAt?: number;
}

export interface ReviewEntry {
  /** `${clipId}:${YYYY-MM-DD}` */
  id: string;
  clipId: string;
  reviewedAt: number;
}

export type ThemeMode = 'system' | 'light' | 'dark';
export type LangMode = 'auto' | 'zh' | 'en';

export interface SyncSettings {
  enabled: boolean;
  /** WebDAV root, e.g. https://dav.jianguoyun.com/dav/ */
  url: string;
  username: string;
  /** App password. Runtime only — stored encrypted as a WebCrypto secret. */
  password?: string;
  /** Remote folder holding marklet-backup.json */
  folder: string;
  /** Auto-sync period in minutes */
  intervalMinutes: number;
}

export const DEFAULT_SYNC: SyncSettings = {
  enabled: false,
  url: '',
  username: '',
  folder: 'marklet',
  intervalMinutes: 15,
};

export interface SyncStatus {
  lastSyncAt?: number;
  lastError?: string;
  /** human readable error detail (HTTP code / parse failure) */
  lastErrorDetail?: string;
  added?: number;
  updated?: number;
  total?: number;
  running?: boolean;
  lastSnapshotAt?: number;
  lastSnapshotError?: string;
  lastDurationMs?: number;
  lastHistoryId?: string;
}

export interface Settings {
  theme: ThemeMode;
  lang: LangMode;
  /** Show floating button on text selection */
  floatButton: boolean;
  /** Daily review cards in popup */
  dailyReview: boolean;
  /** Auto-collapse note editor after repeated skips */
  adaptiveNote: boolean;
  sync: SyncSettings;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  lang: 'auto',
  floatButton: true,
  dailyReview: true,
  adaptiveNote: true,
  sync: DEFAULT_SYNC,
};

export interface ExportBundle {
  app: 'marklet';
  version: 1 | 2;
  exportedAt: number;
  clips: Clip[];
  collections?: Collection[];
}

export interface SyncHistoryEntry {
  id: string;
  at: number;
  ok: boolean;
  error?: string;
  errorDetail?: string;
  added: number;
  updated: number;
  total: number;
  pushed: boolean;
  conflicts: number;
  snapshotId?: string;
  snapshotError?: string;
  durationMs?: number;
}

export interface Snapshot {
  id: string;
  /** Local calendar day, YYYY-MM-DD. */
  day: string;
  createdAt: number;
  reason: 'daily' | 'checkpoint' | 'manual';
  bundle: ExportBundle;
}

export interface SnapshotMeta {
  id: string;
  day: string;
  createdAt: number;
  reason: Snapshot['reason'];
  clips: number;
  collections: number;
}

export interface RestoreRecord {
  checkpointId: string;
  snapshotId: string;
  at: number;
}

export interface SaveClipData {
  quote: string;
  note: string;
  tags: string[];
  source: ClipSource;
  kind?: ClipKind;
  imageUrl?: string;
  pageContent?: string;
}

/** Runtime messages between content script / pages and background */
export type Msg =
  | { type: 'save-clip'; data: SaveClipData }
  | { type: 'get-clips-for-url'; url: string }
  | { type: 'update-clip'; id: string; patch: Partial<Pick<Clip, 'note' | 'tags' | 'quote' | 'collectionId' | 'source'>> }
  | { type: 'delete-clip'; id: string }
  | { type: 'save-selection' }
  | { type: 'save-image'; srcUrl: string }
  | { type: 'clip-page' }
  | { type: 'sync-now' }
  | { type: 'get-sync-status' }
  | { type: 'open-library' };
