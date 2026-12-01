'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable, type TableColumn } from '@/components/ui/Table';
import {
  calculateDaysAfterSowing,
  getTodayIsoDate,
} from '@/lib/agronomy/das';
import {
  estimateGrowthStage,
  getCropScheduleReference,
  getNextScheduledScoutingDate,
  type GrowthStageWindow,
} from '@/lib/agronomy/schedules';
import { formatAreaWithNormalized } from '@/lib/agronomy/units';
import {
  createRealisticDemoWorkspace,
  saveDemoState,
} from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';

const STAGE_COLUMNS: readonly TableColumn<GrowthStageWindow>[] = [
  {
    key: 'label',
    header: 'Stage (Demo Estimate)',
    render: (row) => <span className="font-semibold">{row.label}</span>,
  },
  {
    key: 'window',
    header: 'DAS Window',
    render: (row) => (
      <span className="font-mono text-xs">
        {row.minDas}–{row.maxDas} days
      </span>
    ),
  },
  {
    key: 'summary',
    header: 'Focus',
    render: (row) => (
      <span className="text-[var(--color-ink-muted)]">{row.summary}</span>
    ),
  },
];

export function CropCycleDetailView({ cycleId }: { cycleId: string }) {
  const snapshot = useDemoWorkspace();
  const [visitDate, setVisitDate] = useState('');

  if (!snapshot.hydrated) {
    return <LoadingState label="Loading crop cycle details..." />;
  }

  const effectiveVisitDate = visitDate || getTodayIsoDate();

  const state = snapshot.ok ? snapshot.data : null;
  const cycle = state?.cropCycles.find((c) => c.id === cycleId) ?? null;
  const farm = cycle
    ? state?.farms.find((f) => f.id === cycle.farmId) ?? null
    : null;

  if (!cycle) {
    return (
      <>
        <PageHeader
          breadcrumbs={[
            { label: 'Dashboard', href: '/dashboard' },
            { label: 'Crop Cycles', href: '/crop-cycles' },
            { label: cycleId },
          ]}
          title="Crop Cycle Not Found Locally"
          description="No matching crop cycle was found in this browser’s local demo storage."
        />
        <EmptyState
          title={`Cycle "${cycleId}" is not in local storage`}
          description="Create a crop cycle via onboarding or load the realistic demo dataset to inspect a sample cycle."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/crop-cycles">
                <Button variant="outline">Back to Crop Cycles</Button>
              </Link>
              <Button
                variant="primary"
                onClick={() => {
                  const res = saveDemoState(createRealisticDemoWorkspace(true));
                  if (res.ok) notifyDemoStoreChanged();
                }}
              >
                Load Demo Cycle
              </Button>
            </div>
          }
        />
      </>
    );
  }

  const dasResult = calculateDaysAfterSowing(cycle.sowingDate, effectiveVisitDate);
  const stageEstimate =
    dasResult.status === 'valid'
      ? estimateGrowthStage(cycle.crop, dasResult.das)
      : null;
  const schedule = getCropScheduleReference(cycle.crop);
  const lastReport =
    state?.weeklyReports
      .filter((r) => r.cycleId === cycle.id)
      .sort((a, b) => b.visitDate.localeCompare(a.visitDate))[0] ?? null;
  const nextScouting = getNextScheduledScoutingDate(
    cycle.sowingDate,
    lastReport?.visitDate,
    effectiveVisitDate,
  );

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Crop Cycles', href: '/crop-cycles' },
          { label: cycle.crop.toUpperCase() },
        ]}
        title={`${cycle.crop.charAt(0).toUpperCase() + cycle.crop.slice(1)}${cycle.variety ? ` — ${cycle.variety}` : ''}`}
        description={
          farm
            ? `${farm.name} • ${formatAreaWithNormalized(farm.area, farm.areaUnit)}`
            : 'Crop cycle details'
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={`/crop-cycles/${cycle.id}/edit`}>
              <Button variant="outline">Edit Cycle</Button>
            </Link>
            <Link href="/scouting/capture">
              <Button variant="primary">Start Weekly Scouting</Button>
            </Link>
          </div>
        }
      />

      <Alert tone="info" title="Demo Schedule & Estimate Notice">
        {schedule.sourceLabel}. Growth stages are estimates based on Days After
        Sowing (DAS) and do not prescribe fertilizer quantities or chemical
        treatments.
      </Alert>

      {/* Key Cycle Metrics + Visit Date DAS Checker */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Cycle Overview"
            description="Normalized area, dates, and field conditions."
          />
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase text-[var(--color-ink-subtle)]">
                Sowing / Transplanting Date
              </dt>
              <dd className="mt-1 text-base font-bold text-[var(--color-ink)]">
                {cycle.sowingDate}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-[var(--color-ink-subtle)]">
                Next Scheduled Scouting
              </dt>
              <dd className="mt-1 text-base font-bold text-[var(--color-ink)]">
                {nextScouting ?? 'Unavailable'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-[var(--color-ink-subtle)]">
                Soil Type
              </dt>
              <dd className="mt-1 text-sm font-medium text-[var(--color-ink)]">
                {cycle.soilType ?? 'Not specified'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-[var(--color-ink-subtle)]">
                Irrigation Method
              </dt>
              <dd className="mt-1 text-sm font-medium text-[var(--color-ink)]">
                {cycle.irrigationMethod ?? 'Not specified'}
              </dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader
            title="DAS & Stage Calculator"
            description="Check crop age on a selected visit date."
          />
          <div className="mt-4 space-y-4">
            <Input
              label="Selected Visit Date"
              type="date"
              value={effectiveVisitDate}
              onChange={(e) => setVisitDate(e.target.value)}
            />

            {dasResult.status === 'valid' ? (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-leaf-50)] p-3.5">
                <p className="text-xs font-semibold uppercase text-[var(--color-forest-900)]">
                  Days After Sowing (DAS)
                </p>
                <p className="mt-1 text-2xl font-bold text-[var(--color-forest-900)]">
                  {dasResult.das} days
                </p>
                {stageEstimate && (
                  <div className="mt-2 space-y-1">
                    <StatusBadge tone="info">
                      Estimated Stage: {stageEstimate.stageLabel}
                    </StatusBadge>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      {stageEstimate.summary}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <Alert tone="warning" title="Invalid or Future Sowing Date">
                {dasResult.message}
              </Alert>
            )}
          </div>
        </Card>
      </div>

      {/* Reviewed / Demo Reference Schedule */}
      <Card>
        <CardHeader
          title="Reference Growth-Stage Schedule (Demo)"
          description="Qualitative observation windows only — no fertilizer or chemical dosages."
          action={<StatusBadge tone="info">Demo Reference</StatusBadge>}
        />
        <div className="mt-4">
          <DataTable
            caption={`${cycle.crop} demo growth stage schedule`}
            columns={STAGE_COLUMNS}
            rows={schedule.stages}
            getRowKey={(row) => row.id}
          />
        </div>
      </Card>
    </>
  );
}
