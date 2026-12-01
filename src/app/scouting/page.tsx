'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { SyncQueuePanel } from '@/components/pwa/PwaSupport';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';

function subscribeOnline(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

export default function WeeklyScoutingPage() {
  const snapshot = useDemoWorkspace();
  const visits = snapshot.ok ? snapshot.data.scoutingVisits : [];
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => (typeof navigator === 'undefined' ? true : navigator.onLine),
    () => true,
  );

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Weekly Scouting' },
        ]}
        title="Weekly Scouting"
        description="Capture 5–6 plant or leaf samples each week, save drafts offline, and sync when connected."
        actions={
          <Link href="/scouting/capture">
            <Button variant="primary">Start New Scouting Visit</Button>
          </Link>
        }
      />

      <Alert tone="info" title="AI Analysis & Offline Notice">
        If AI analysis is not connected, visits are saved with status{' '}
        <strong>Analysis not connected</strong>. Offline drafts and queued
        submissions are stored locally on this device until you sync online.
      </Alert>

      <SyncQueuePanel isOnline={isOnline} />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading scouting visits..." />
      ) : visits.length === 0 ? (
        <EmptyState
          title="No synced scouting visits recorded yet"
          description="Start a dated scouting visit with 5–6 plant or leaf samples."
          action={
            <Link href="/scouting/capture">
              <Button variant="primary">Capture 5–6 Samples</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {visits.slice(0, 3).map((visit) => (
            <Card key={visit.id}>
              <CardHeader
                title={`Visit on ${visit.visitDate}`}
                description={`${visit.validSampleCount} valid samples recorded`}
                action={
                  <StatusBadge tone="info">
                    {visit.analysisStatus === 'not-connected'
                      ? 'Analysis not connected'
                      : 'Demo report'}
                  </StatusBadge>
                }
              />
              {visit.visitNotes && (
                <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                  {visit.visitNotes}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link href="/scouting/report">
                  <Button variant="outline">View Weekly Report</Button>
                </Link>
                <Link href="/crop-history">
                  <Button variant="secondary">Full Crop History</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
