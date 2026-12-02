'use client';

import Link from 'next/link';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';

export default function ExpertReviewQueuePage() {
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;

  const flaggedVisits = (state?.scoutingVisits ?? []).filter(
    (v) =>
      v.expertReviewRequested ||
      v.lastAnalysis?.supportStatus === 'uncertain' ||
      v.lastAnalysis?.supportStatus === 'unsupported',
  );

  return (
    <AppShell workspace="support">
      <PageHeader
        breadcrumbs={[
          { label: 'Support Workspace' },
          { label: 'Expert Review Queue' },
        ]}
        title="Expert Review Queue"
        description="Review flagged plant/leaf observations with low AI confidence or farmer review requests."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/support/schedules">
              <Button variant="outline">Agronomy Schedules</Button>
            </Link>
            <Link href="/support/admin">
              <Button variant="secondary">Model Status</Button>
            </Link>
          </div>
        }
      />

      <Alert tone="info" title="Support & Agronomy Verification">
        Flagged scouting observations and farmer review requests appear below for
        agronomist verification.
      </Alert>

      {!snapshot.hydrated ? (
        <LoadingState label="Loading expert review queue..." />
      ) : flaggedVisits.length === 0 ? (
        <EmptyState
          title="No observations pending expert review"
          description="When a farmer requests an agronomist check or Gemini flags an observation with low confidence, it will appear here."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/support/schedules">
                <Button variant="outline">Agronomy Schedules</Button>
              </Link>
              <Link href="/support/admin">
                <Button variant="secondary">Model Status</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          {flaggedVisits.map((visit) => {
            const cycle = state?.cropCycles.find((c) => c.id === visit.cycleId);
            return (
              <Card key={visit.id}>
                <CardHeader
                  title={`Observation ${visit.id} — ${(cycle?.crop ?? 'tomato').toUpperCase()}`}
                  description={`Visit date: ${visit.visitDate} • ${visit.validSampleCount} samples`}
                  action={
                    <StatusBadge tone="warning">Pending Review</StatusBadge>
                  }
                />
                <p className="mt-2 text-sm text-[var(--color-ink)]">
                  {visit.lastAnalysis?.predictedObservation ??
                    visit.visitNotes ??
                    'Farmer requested expert verification of leaf samples.'}
                </p>
                <div className="mt-4">
                  <Link href={`/support/review-queue/${visit.id}`}>
                    <Button variant="primary">Review Observation</Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
