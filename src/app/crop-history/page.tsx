'use client';

import Link from 'next/link';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  AgriFeatureIcon,
  CircularProgressRing,
  CropPhotoThumb,
} from '@/components/ui/CropVisuals';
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
    return { label: 'First recorded check', tone: 'neutral' };
  }
  switch (trend) {
    case 'Improving':
      return { label: '↑ Better than last week', tone: 'success' };
    case 'Stable':
      return { label: '→ Similar to last week', tone: 'info' };
    case 'Worsening':
      return { label: '↓ Needs another check', tone: 'warning' };
    default:
      return { label: 'Recorded check', tone: 'neutral' };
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
          { label: 'Crop History' },
        ]}
        title="Crop History & Past Scans"
        description="See how your crops have progressed week by week."
        actions={
          <Link href="/scouting/capture">
            <Button variant="primary" size="lg" className="gap-2">
              <AgriFeatureIcon name="scan-plant" className="h-5 w-5" />
              <span>Scan My Plant</span>
            </Button>
          </Link>
        }
      />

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
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <CropPhotoThumb
                      crop={cycle?.crop ?? 'tomato'}
                      className="h-16 w-16 rounded-[var(--radius-lg)]"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={simpleTrend.tone}>
                          {simpleTrend.label}
                        </StatusBadge>
                        <StatusBadge
                          tone={
                            visit.analysisStatus === 'ai-analyzed'
                              ? 'success'
                              : 'neutral'
                          }
                        >
                          {visit.analysisStatus === 'ai-analyzed'
                            ? 'AI Analyzed'
                            : 'Saved on Phone'}
                        </StatusBadge>
                      </div>
                      <h2 className="mt-1.5 text-lg font-extrabold text-[var(--color-ink)]">
                        {cropLabel} — {visit.visitDate}
                      </h2>
                      <p className="text-xs font-semibold text-[var(--color-ink-muted)]">
                        {visit.validSampleCount} leaf photos captured
                      </p>
                    </div>
                  </div>

                  {typeof visit.observedHealthScore === 'number' && (
                    <CircularProgressRing
                      value={visit.observedHealthScore}
                      max={100}
                      size={58}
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
                </div>

                {visit.lastAnalysis?.predictedObservation && (
                  <p className="mt-3 rounded-[var(--radius-md)] bg-[var(--color-leaf-50)] px-3.5 py-2.5 text-sm font-bold text-[var(--color-forest-900)]">
                    {visit.lastAnalysis.predictedObservation}
                  </p>
                )}

                {visit.visitNotes && (
                  <p className="mt-2 text-xs font-medium text-[var(--color-ink-muted)]">
                    Note: {visit.visitNotes}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href="/scouting/report">
                    <Button variant="primary">View Full Report</Button>
                  </Link>
                  <Link href="/scouting">
                    <Button variant="outline">6-Sample Field Test</Button>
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
