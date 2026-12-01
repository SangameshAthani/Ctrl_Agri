'use client';

import Link from 'next/link';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatAreaWithNormalized } from '@/lib/agronomy/units';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';

export function FarmDetailView({ farmId }: { farmId: string }) {
  const snapshot = useDemoWorkspace();

  if (!snapshot.hydrated) {
    return <LoadingState label="Loading farm details..." />;
  }

  const state = snapshot.ok ? snapshot.data : null;
  const farm = state?.farms.find((f) => f.id === farmId) ?? null;
  const linkedCycles =
    state?.cropCycles.filter((c) => c.farmId === farmId) ?? [];

  if (!farm) {
    return (
      <>
        <PageHeader
          breadcrumbs={[
            { label: 'Home', href: '/dashboard' },
            { label: 'Farms', href: '/farms' },
            { label: farmId },
          ]}
          title="Farm Not Found Locally"
          description="No matching farm was found in this browser’s local storage."
        />
        <EmptyState
          title={`Farm "${farmId}" is not saved locally`}
          description="Return to Farms or set up a farm through onboarding."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/farms">
                <Button variant="outline">Back to Farms</Button>
              </Link>
              <Link href="/create-account">
                <Button variant="primary">Add Farm</Button>
              </Link>
            </div>
          }
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: 'Home', href: '/dashboard' },
          { label: 'Farms', href: '/farms' },
          { label: farm.name },
        ]}
        title={farm.name}
        description={formatAreaWithNormalized(farm.area, farm.areaUnit)}
        actions={<StatusBadge tone="info">Saved Locally</StatusBadge>}
      />

      <Alert tone="info" title="Demo Local Storage">
        Farm details are stored locally in this browser until PostgreSQL is
        connected.
      </Alert>

      <Card>
        <CardHeader
          title="Linked Crop Cycles"
          description={`${linkedCycles.length} crop cycle${linkedCycles.length === 1 ? '' : 's'} on this farm.`}
          action={
            <Link href="/crop-cycles">
              <Button variant="outline">All Crop Cycles</Button>
            </Link>
          }
        />
        {linkedCycles.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No crop cycles on this farm yet"
              description="Add a tomato, rice, or cotton crop cycle to start tracking."
              action={
                <Link href="/create-account">
                  <Button variant="primary">Add Crop Cycle</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {linkedCycles.map((cycle) => (
              <li
                key={cycle.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4"
              >
                <div>
                  <p className="text-base font-bold text-[var(--color-ink)]">
                    {cycle.crop.charAt(0).toUpperCase() + cycle.crop.slice(1)}
                    {cycle.variety ? ` — ${cycle.variety}` : ''}
                  </p>
                  <p className="text-xs text-[var(--color-ink-muted)]">
                    Planted: {cycle.sowingDate}
                  </p>
                </div>
                <Link href={`/crop-cycles/${cycle.id}`}>
                  <Button variant="secondary">View Details</Button>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
