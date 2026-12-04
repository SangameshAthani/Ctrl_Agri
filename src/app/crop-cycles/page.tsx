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
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  calculateDaysAfterSowing,
  getTodayIsoDate,
} from '@/lib/agronomy/das';
import { estimateGrowthStage } from '@/lib/agronomy/schedules';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';
import { CROP_CATALOG } from '@/types/crop';

export default function CropCyclesPage() {
  const snapshot = useDemoWorkspace();
  const cropCycles = snapshot.ok ? snapshot.data.cropCycles : [];
  const todayIso = snapshot.hydrated ? getTodayIsoDate() : '';

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'My Crops' },
        ]}
        title="My Planted Crops"
        description="View your active crops, Days After Sowing (DAS), growth stage, and irrigation details."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/crop-cycles/new">
              <Button variant="primary" className="gap-2">
                <AgriFeatureIcon name="sprout" className="h-5 w-5" />
                <span>+ New Crop Cycle</span>
              </Button>
            </Link>
            <Link href="/farms">
              <Button variant="outline">My Farms</Button>
            </Link>
          </div>
        }
      />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading crop cycles..." />
      ) : cropCycles.length === 0 ? (
        <EmptyState
          title="No crop cycles saved yet"
          description="Start a crop cycle to track Days After Sowing (DAS) and daily care tasks."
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
            const meta =
              CROP_CATALOG.find((c) => c.id === cycle.crop) ?? null;
            const durationDays = Number(
              meta?.typicalCycleDays.match(/\d+/g)?.pop() ?? 120
            );
            const currentDas =
              dasResult?.status === 'valid' ? dasResult.das : 0;

            return (
              <Card key={cycle.id} className="flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <CropPhotoThumb
                        crop={cycle.crop}
                        className="h-18 w-18 rounded-[var(--radius-lg)]"
                      />
                      <div>
                        <StatusBadge tone="success">
                          {stage ? stage.stageLabel : 'Active'}
                        </StatusBadge>
                        <h2 className="mt-1.5 text-lg font-extrabold text-[var(--color-ink)]">
                          {meta?.label ??
                            cycle.crop.charAt(0).toUpperCase() +
                              cycle.crop.slice(1)}
                        </h2>
                        {cycle.variety && (
                          <p className="text-xs font-bold text-[var(--color-forest-900)]">
                            Variety: {cycle.variety}
                          </p>
                        )}
                        <p className="text-xs font-medium text-[var(--color-ink-muted)]">
                          Planted: {cycle.sowingDate}
                        </p>
                      </div>
                    </div>

                    <CircularProgressRing
                      value={currentDas}
                      max={durationDays}
                      size={58}
                      label={`Day ${currentDas}`}
                      sublabel={`/${durationDays}d`}
                      tone="green"
                    />
                  </div>

                  {/* Visual Soil & Water Pills */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2.5">
                      <AgriFeatureIcon
                        name="sprout"
                        className="h-4 w-4 shrink-0 text-[var(--color-forest-900)]"
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase text-[var(--color-ink-muted)]">
                          Soil
                        </p>
                        <p className="truncate font-extrabold text-[var(--color-ink)]">
                          {cycle.soilType ?? 'Standard'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2.5">
                      <AgriFeatureIcon
                        name="water"
                        className="h-4 w-4 shrink-0 text-[#1E40AF]"
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase text-[var(--color-ink-muted)]">
                          Watering
                        </p>
                        <p className="truncate font-extrabold text-[var(--color-ink)]">
                          {cycle.irrigationMethod ?? 'Standard'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-3">
                  <Link href={`/crop-cycles/${cycle.id}`}>
                    <Button variant="primary">View Details</Button>
                  </Link>
                  <Link href="/scouting">
                    <Button variant="secondary">Field Visit</Button>
                  </Link>
                  <Link href={`/crop-cycles/${cycle.id}/edit`}>
                    <Button variant="outline">Edit</Button>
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
