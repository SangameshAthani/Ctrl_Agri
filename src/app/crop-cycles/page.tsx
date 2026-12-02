'use client';

import Link from 'next/link';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  calculateDaysAfterSowing,
  getTodayIsoDate,
} from '@/lib/agronomy/das';
import { estimateGrowthStage } from '@/lib/agronomy/schedules';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';

export default function CropCyclesPage() {
  const snapshot = useDemoWorkspace();
  const cropCycles = snapshot.ok ? snapshot.data.cropCycles : [];
  const todayIso = snapshot.hydrated ? getTodayIsoDate() : '';

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Crop Cycles' },
        ]}
        title="Crop Cycles"
        description="Track tomato, rice, and cotton cycles with sowing dates, soil type, and irrigation method."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/crop-cycles/new">
              <Button variant="primary">Create Crop Cycle</Button>
            </Link>
            <Link href="/create-account">
              <Button variant="outline">Farm Setup</Button>
            </Link>
          </div>
        }
      />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading crop cycles..." />
      ) : cropCycles.length === 0 ? (
        <EmptyState
          title="No crop cycles saved yet"
          description="Create a tomato, rice, or cotton crop cycle to track Days After Sowing (DAS) and weekly care."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/crop-cycles/new">
                <Button variant="primary">Create Crop Cycle</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {cropCycles.map((cycle) => {
            const dasResult = todayIso
              ? calculateDaysAfterSowing(cycle.sowingDate, todayIso)
              : null;
            const stage =
              dasResult?.status === 'valid'
                ? estimateGrowthStage(cycle.crop, dasResult.das)
                : null;
            return (
              <Card key={cycle.id}>
                <CardHeader
                  title={`${cycle.crop.charAt(0).toUpperCase() + cycle.crop.slice(1)}${cycle.variety ? ` — ${cycle.variety}` : ''}`}
                  description={`Sowing / Transplanting: ${cycle.sowingDate}${dasResult?.status === 'valid' ? ` (${dasResult.das} DAS)` : ''}`}
                  action={
                    <StatusBadge tone="success">
                      {stage ? stage.stageLabel : 'Active'}
                    </StatusBadge>
                  }
                />
                <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                  Soil: {cycle.soilType ?? 'Not specified'} • Irrigation:{' '}
                  {cycle.irrigationMethod ?? 'Not specified'}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href={`/crop-cycles/${cycle.id}`}>
                    <Button variant="outline">View Details</Button>
                  </Link>
                  <Link href={`/crop-cycles/${cycle.id}/edit`}>
                    <Button variant="ghost">Edit</Button>
                  </Link>
                  <Link href="/scouting">
                    <Button variant="secondary">Weekly Scouting</Button>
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
