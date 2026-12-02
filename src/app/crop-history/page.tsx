'use client';

import Link from 'next/link';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CropIllustration } from '@/components/ui/CropVisuals';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { StatusBadge, type BadgeTone } from '@/components/ui/StatusBadge';
import {
  compareScoutingVisits,
  type TrendLabel,
} from '@/lib/agronomy/scouting';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';

function getSimpleTrend(
  trend: TrendLabel,
  hasPrevious: boolean,
): {
  label: string;
  tone: BadgeTone;
} {
  if (!hasPrevious) {
    return { label: 'No earlier photo to compare', tone: 'neutral' };
  }
  switch (trend) {
    case 'Improving':
      return { label: 'Looks better than last week', tone: 'success' };
    case 'Stable':
      return { label: 'Looks similar to last week', tone: 'info' };
    case 'Worsening':
      return { label: 'Needs another check', tone: 'warning' };
    default:
      return { label: 'Not enough checks yet', tone: 'neutral' };
  }
}

export default function CropHistoryPage() {
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;

  const sortedVisits = [...(state?.scoutingVisits ?? [])].sort((a, b) =>
    b.visitDate.localeCompare(a.visitDate),
  );

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Home', href: '/dashboard' },
          { label: 'History' },
        ]}
        title="Crop History"
        description="Your past crop checks and week-to-week changes."
        actions={
          <Link href="/scouting/capture">
            <Button variant="primary" size="lg">
              Check My Crop
            </Button>
          </Link>
        }
      />

      <Alert tone="info" title="Simple Comparisons">
        We only show a change when there are enough valid checks to compare.
      </Alert>

      {!snapshot.hydrated ? (
        <LoadingState label="Loading your crop history..." />
      ) : sortedVisits.length === 0 ? (
        <EmptyState
          title="No past crop checks yet"
          description="Take 5 leaf photos to save your first weekly crop check."
          action={
            <Link href="/scouting/capture">
              <Button variant="primary" size="lg">
                Start First Crop Check
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {sortedVisits.map((visit, index) => {
            const cycle = state?.cropCycles.find((c) => c.id === visit.cycleId);
            const cropLabel = cycle
              ? cycle.crop.charAt(0).toUpperCase() + cycle.crop.slice(1)
              : 'Crop';
            const previous =
              sortedVisits
                .slice(index + 1)
                .find((older) => older.cycleId === visit.cycleId) ?? null;
            const comparison = compareScoutingVisits(visit, previous);
            const simpleTrend = getSimpleTrend(
              comparison.trend,
              Boolean(previous),
            );

            return (
              <Card key={visit.id}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <CropIllustration
                      crop={cycle?.crop ?? 'tomato'}
                      className="h-14 w-14 shrink-0"
                    />
                    <div>
                      <h2 className="text-lg font-bold text-[var(--color-ink)]">
                        {cropLabel} — {visit.visitDate}
                      </h2>
                      <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
                        {visit.validSampleCount} photos •{' '}
                        {visit.analysisStatus === 'ai-analyzed'
                          ? 'AI Analyzed'
                          : visit.analysisStatus === 'not-connected'
                            ? 'Saved on this phone'
                            : 'Recorded'}
                        {typeof visit.observedHealthScore === 'number'
                          ? ` • Health Score: ${visit.observedHealthScore}/100`
                          : ''}
                      </p>
                      {visit.lastAnalysis?.predictedObservation && (
                        <p className="mt-1.5 text-sm font-medium text-[var(--color-ink)]">
                          {visit.lastAnalysis.predictedObservation}
                        </p>
                      )}
                      {visit.visitNotes && (
                        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                          Note: {visit.visitNotes}
                        </p>
                      )}
                    </div>
                  </div>
                  <StatusBadge tone={simpleTrend.tone}>
                    {simpleTrend.label}
                  </StatusBadge>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href="/scouting/report">
                    <Button variant="outline">View Result</Button>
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
