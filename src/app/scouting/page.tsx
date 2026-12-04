'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { SyncQueuePanel } from '@/components/pwa/PwaSupport';
import PlantNetFieldTestSection from '@/components/scouting/PlantNetFieldTestSection';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import {
  AgriFeatureIcon,
  CircularProgressRing,
} from '@/components/ui/CropVisuals';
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
          { label: 'Field Visit & Scouting' },
        ]}
        title="Field Visit & 6-Sample Plant Check"
        description="Snap 6 plant photographs in the field for instant Pl@ntNet species identification and weekly Gemini AI leaf health reports."
        actions={
          <Link href="/scouting/capture">
            <Button variant="primary" className="gap-2">
              <AgriFeatureIcon name="camera" className="h-5 w-5" />
              <span>Start Weekly Leaf Check</span>
            </Button>
          </Link>
        }
      />

      {/* 3-Step Visual Field Guide Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 shadow-2xs">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]">
            <AgriFeatureIcon name="camera" className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-[var(--color-ink)]">
              1. Snap 6 Samples
            </p>
            <p className="text-xs font-medium text-[var(--color-ink-muted)]">
              Leaves, flowers, or fruits
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 shadow-2xs">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[#FEF3C7] text-[#B45309]">
            <AgriFeatureIcon name="scan-plant" className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-[var(--color-ink)]">
              2. Instant Plant ID
            </p>
            <p className="text-xs font-medium text-[var(--color-ink-muted)]">
              Pl@ntNet v2 &amp; Gemini Vision
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 shadow-2xs">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[#EFF6FF] text-[#1E40AF]">
            <AgriFeatureIcon name="crop-health" className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-[var(--color-ink)]">
              3. Offline &amp; Sync
            </p>
            <p className="text-xs font-medium text-[var(--color-ink-muted)]">
              Saved on phone in the field
            </p>
          </div>
        </div>
      </div>

      <SyncQueuePanel isOnline={isOnline} />

      <div className="my-6">
        <PlantNetFieldTestSection visitLabel="Field Visit 6-Sample Plant Identification" />
      </div>

      {!snapshot.hydrated ? (
        <LoadingState label="Loading scouting visits..." />
      ) : visits.length === 0 ? (
        <EmptyState
          title="No weekly health checks recorded yet"
          description="Tap below to capture 5–6 leaf photos for your weekly crop health score."
          action={
            <Link href="/scouting/capture">
              <Button variant="primary">Capture 5–6 Leaf Samples</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <h2 className="text-base font-extrabold uppercase tracking-wide text-[var(--color-ink-muted)]">
            Past Weekly Field Visits ({visits.length})
          </h2>
          {visits.slice(0, 5).map((visit) => (
            <Card key={visit.id}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <CardHeader
                  icon={
                    <AgriFeatureIcon name="crop-history" className="h-6 w-6" />
                  }
                  title={`Field Visit on ${visit.visitDate}`}
                  description={`${visit.validSampleCount} samples captured`}
                />
                <div className="flex items-center gap-3">
                  {typeof visit.observedHealthScore === 'number' && (
                    <CircularProgressRing
                      value={visit.observedHealthScore}
                      max={100}
                      size={54}
                      label={`${visit.observedHealthScore}`}
                      sublabel="Health"
                      tone={
                        visit.observedHealthScore >= 75
                          ? 'green'
                          : visit.observedHealthScore >= 50
                            ? 'amber'
                            : 'red'
                      }
                    />
                  )}
                  <StatusBadge
                    tone={
                      visit.analysisStatus === 'ai-analyzed'
                        ? 'success'
                        : 'neutral'
                    }
                  >
                    {visit.analysisStatus === 'ai-analyzed'
                      ? 'AI Analyzed'
                      : 'Saved'}
                  </StatusBadge>
                </div>
              </div>
              {visit.lastAnalysis?.predictedObservation && (
                <p className="mt-3 rounded-[var(--radius-md)] bg-[var(--color-leaf-50)] px-3 py-2 text-sm font-bold text-[var(--color-forest-900)]">
                  Leaf Check: {visit.lastAnalysis.predictedObservation}
                </p>
              )}
              {visit.visitNotes && (
                <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                  Notes: {visit.visitNotes}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link href="/scouting/report">
                  <Button variant="primary">View Health Report</Button>
                </Link>
                <Link href="/crop-history">
                  <Button variant="outline">Full Crop History</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
