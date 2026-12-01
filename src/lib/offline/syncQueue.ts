import type {
  ScoutingSampleItem,
  ScoutingVisitRecord,
} from '@/lib/agronomy/scouting';

export type OfflineSyncStatus = 'queued' | 'syncing' | 'synced' | 'failed';

export interface ScoutingDraftOffline {
  cycleId: string;
  visitDate: string;
  visitNotes: string;
  samples: ScoutingSampleItem[];
  savedAt: string;
}

export interface QueuedScoutingVisit {
  clientMutationId: string;
  visit: ScoutingVisitRecord;
  syncStatus: OfflineSyncStatus;
  lastAttemptAt?: string;
  errorMessage?: string;
}

const DRAFT_STORAGE_KEY = 'ctrl_agri_scouting_draft_v1';
const QUEUE_STORAGE_KEY = 'ctrl_agri_scouting_sync_queue_v1';
const QUEUE_EVENT_NAME = 'ctrl-agri-sync-queue-change';

/**
 * Pure idempotent enqueue: if a visit with the same clientMutationId
 * already exists in the queue, updates it instead of creating a duplicate.
 */
export function enqueueVisitIdempotent(
  queue: readonly QueuedScoutingVisit[],
  visit: ScoutingVisitRecord,
): QueuedScoutingVisit[] {
  const existing = queue.find((item) => item.clientMutationId === visit.id);
  if (existing) {
    return queue.map((item) =>
      item.clientMutationId === visit.id
        ? { ...item, visit, syncStatus: 'queued', errorMessage: undefined }
        : item,
    );
  }
  return [
    {
      clientMutationId: visit.id,
      visit,
      syncStatus: 'queued',
    },
    ...queue,
  ];
}

/**
 * Pure idempotent merge: ensures retrying sync never creates duplicate visits.
 */
export function mergeSyncedVisitIdempotent(
  existingVisits: readonly ScoutingVisitRecord[],
  syncedVisit: ScoutingVisitRecord,
): ScoutingVisitRecord[] {
  const exists = existingVisits.some((v) => v.id === syncedVisit.id);
  if (exists) {
    return existingVisits.map((v) =>
      v.id === syncedVisit.id ? syncedVisit : v,
    );
  }
  return [syncedVisit, ...existingVisits];
}

export function saveOfflineScoutingDraft(draft: ScoutingDraftOffline): boolean {
  if (typeof window === 'undefined') return false;
  try {
    // Never store large object/data URLs in localStorage
    const sanitized: ScoutingDraftOffline = {
      ...draft,
      samples: draft.samples.map((s) => ({ ...s, previewUrl: undefined })),
    };
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(sanitized));
    return true;
  } catch {
    return false;
  }
}

export function loadOfflineScoutingDraft(): ScoutingDraftOffline | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ScoutingDraftOffline;
  } catch {
    return null;
  }
}

export function clearOfflineScoutingDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadSyncQueue(): QueuedScoutingVisit[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedScoutingVisit[]) : [];
  } catch {
    return [];
  }
}

export function saveSyncQueue(queue: readonly QueuedScoutingVisit[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    window.dispatchEvent(new Event(QUEUE_EVENT_NAME));
    return true;
  } catch {
    return false;
  }
}

export function subscribeSyncQueue(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(QUEUE_EVENT_NAME, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(QUEUE_EVENT_NAME, callback);
    window.removeEventListener('storage', callback);
  };
}
