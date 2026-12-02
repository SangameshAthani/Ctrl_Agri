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

      <Alert tone="info" title="Gemini AI Vision & Offline Sync">
        Upload 5–6 clear leaf samples from different field zones for context-aware
        Gemini AI disease diagnosis and bilingual care advice. If you are offline
        in the field, drafts and visits are queued locally until internet connectivity returns.
      </Alert>

      <SyncQueuePanel isOnline={isOnline} />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading scouting visits..." />
      ) : visits.length === 0 ? (
        <EmptyState
          title="No scouting visits recorded yet"
          description="Start a dated scouting visit with 5–6 plant or leaf samples."
          action={
            <Link href="/scouting/capture">
              <Button variant="primary">Capture 5–6 Samples</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {visits.slice(0, 5).map((visit) => (
            <Card key={visit.id}>
              <CardHeader
                title={`Visit on ${visit.visitDate}`}
                description={`${visit.validSampleCount} valid samples recorded${typeof visit.observedHealthScore === 'number' ? ` • Health Score: ${visit.observedHealthScore}/100` : ''}`}
                action={
                  <StatusBadge
                    tone={
                      visit.analysisStatus === 'ai-analyzed'
                        ? 'success'
                        : 'neutral'
                    }
                  >
                    {visit.analysisStatus === 'ai-analyzed'
                      ? 'AI Analyzed'
                      : 'Pending Analysis'}
                  </StatusBadge>
                }
              />
              {visit.lastAnalysis?.predictedObservation && (
                <p className="mt-2 text-sm font-medium text-[var(--color-ink)]">
                  Diagnosis: {visit.lastAnalysis.predictedObservation}
                </p>
              )}
              {visit.visitNotes && (
                <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                  Notes: {visit.visitNotes}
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
