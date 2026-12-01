'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  loadSyncQueue,
  mergeSyncedVisitIdempotent,
  saveSyncQueue,
  subscribeSyncQueue,
  type QueuedScoutingVisit,
} from '@/lib/offline/syncQueue';
import { saveDemoState } from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      process.env.NODE_ENV !== 'production'
    ) {
      return;
    }
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }, []);

  return null;
}

const EMPTY_QUEUE: QueuedScoutingVisit[] = [];
let cachedQueueJson: string | null = null;
let cachedQueueSnapshot: QueuedScoutingVisit[] = EMPTY_QUEUE;

function getQueueSnapshot(): QueuedScoutingVisit[] {
  if (typeof window === 'undefined') return EMPTY_QUEUE;
  try {
    const raw = window.localStorage.getItem('ctrl_agri_scouting_sync_queue_v1');
    if (raw === cachedQueueJson) return cachedQueueSnapshot;
    cachedQueueJson = raw;
    cachedQueueSnapshot = raw ? (JSON.parse(raw) as QueuedScoutingVisit[]) : EMPTY_QUEUE;
    return cachedQueueSnapshot;
  } catch {
    return EMPTY_QUEUE;
  }
}

export function SyncQueuePanel({ isOnline }: { isOnline: boolean }) {
  const queue = useSyncExternalStore(
    subscribeSyncQueue,
    getQueueSnapshot,
    () => EMPTY_QUEUE,
  );
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  async function handleSyncItem(item: QueuedScoutingVisit) {
    if (!isOnline) {
      setSyncNotice('You are offline. Reconnect to sync queued visits.');
      return;
    }
    if (!state) return;

    setSyncingId(item.clientMutationId);
    setSyncNotice(null);

    try {
      const response = await fetch('/api/scouting/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientMutationId: item.clientMutationId,
          cycleId: item.visit.cycleId,
          visitDate: item.visit.visitDate,
          visitNotes: item.visit.visitNotes,
          validSampleCount: item.visit.validSampleCount,
        }),
      });

      if (response.ok) {
        const nextVisits = mergeSyncedVisitIdempotent(
          state.scoutingVisits,
          item.visit,
        );
        saveDemoState({ ...state, scoutingVisits: nextVisits });
        notifyDemoStoreChanged();

        const nextQueue = loadSyncQueue().map((q) =>
          q.clientMutationId === item.clientMutationId
            ? {
                ...q,
                syncStatus: 'synced' as const,
                lastAttemptAt: new Date().toISOString(),
                errorMessage: undefined,
              }
            : q,
        );
        saveSyncQueue(nextQueue);
        setSyncNotice(`Synced visit ${item.visit.visitDate} to server.`);
      } else if (response.status === 401 || response.status === 503) {
        // Demo local mode fallback: sync idempotently to local demo store
        // while being transparent that cloud sync requires auth + DB.
        const nextVisits = mergeSyncedVisitIdempotent(
          state.scoutingVisits,
          item.visit,
        );
        saveDemoState({ ...state, scoutingVisits: nextVisits });
        notifyDemoStoreChanged();

        const nextQueue = loadSyncQueue().map((q) =>
          q.clientMutationId === item.clientMutationId
            ? {
                ...q,
                syncStatus: 'synced' as const,
                lastAttemptAt: new Date().toISOString(),
                errorMessage:
                  'Synced to local demo store (cloud sync requires server auth & DB).',
              }
            : q,
        );
        saveSyncQueue(nextQueue);
        setSyncNotice(
          `Synced visit ${item.visit.visitDate} to local demo history without duplicates (cloud sync requires login & PostgreSQL).`,
        );
      } else {
        const nextQueue = loadSyncQueue().map((q) =>
          q.clientMutationId === item.clientMutationId
            ? {
                ...q,
                syncStatus: 'failed' as const,
                lastAttemptAt: new Date().toISOString(),
                errorMessage: `Sync failed (HTTP ${response.status}). Retry when ready.`,
              }
            : q,
        );
        saveSyncQueue(nextQueue);
      }
    } catch {
      const nextQueue = loadSyncQueue().map((q) =>
        q.clientMutationId === item.clientMutationId
          ? {
              ...q,
              syncStatus: 'failed' as const,
              lastAttemptAt: new Date().toISOString(),
              errorMessage: 'Network error during sync. Please retry.',
            }
          : q,
      );
      saveSyncQueue(nextQueue);
    } finally {
      setSyncingId(null);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Offline Sync Queue"
        description="Visits saved offline are queued with a unique ID so retries never create duplicates."
        action={
          <StatusBadge tone={isOnline ? 'success' : 'warning'}>
            {isOnline ? 'Online' : 'Offline'}
          </StatusBadge>
        }
      />

      <div className="mt-4 space-y-4">
        <Alert tone="info" title="What Works Offline vs Online">
          <strong>Offline:</strong> Cached app shell, editing/saving scouting
          drafts, and queueing completed visits locally.{' '}
          <strong>Requires Internet:</strong> Live weather advisories, account
          login, AI inference, and cloud sync.
        </Alert>

        {syncNotice && (
          <Alert tone="success" title="Sync Update">
            {syncNotice}
          </Alert>
        )}

        {queue.length === 0 ? (
          <p className="text-sm text-[var(--color-ink-muted)]">
            No queued offline visits right now.
          </p>
        ) : (
          <ul className="space-y-3">
            {queue.map((item) => (
              <li
                key={item.clientMutationId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--color-ink)]">
                    Visit {item.visit.visitDate} ({item.visit.validSampleCount}{' '}
                    samples)
                  </p>
                  <p className="font-mono text-xs text-[var(--color-ink-subtle)]">
                    ID: {item.clientMutationId}
                  </p>
                  {item.errorMessage && (
                    <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                      {item.errorMessage}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <StatusBadge
                    tone={
                      item.syncStatus === 'synced'
                        ? 'success'
                        : item.syncStatus === 'failed'
                          ? 'error'
                          : 'warning'
                    }
                  >
                    {item.syncStatus}
                  </StatusBadge>
                  {item.syncStatus !== 'synced' && (
                    <Button
                      variant="primary"
                      disabled={!isOnline || syncingId === item.clientMutationId}
                      onClick={() => handleSyncItem(item)}
                    >
                      {syncingId === item.clientMutationId
                        ? 'Syncing...'
                        : item.syncStatus === 'failed'
                          ? 'Retry Sync'
                          : 'Sync Now'}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
