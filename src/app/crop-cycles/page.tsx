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

export default function CropCyclesPage() {
  const snapshot = useDemoWorkspace();
  const cropCycles = snapshot.ok ? snapshot.data.cropCycles : [];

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
          <Link href="/create-account">
            <Button variant="primary">Add Cycle via Onboarding</Button>
          </Link>
        }
      />

      <Alert tone="info" title="Demo Local Persistence">
        Crop cycles shown here are saved locally in this browser. DAS and
        growth-stage calculations will be added in the next phase.
      </Alert>

      {!snapshot.hydrated ? (
        <LoadingState label="Loading crop cycles..." />
      ) : cropCycles.length === 0 ? (
        <EmptyState
          title="No crop cycles saved yet"
          description="Complete onboarding to add your first tomato, rice, or cotton crop cycle."
          action={
            <Link href="/create-account">
              <Button variant="primary">Start Farmer Onboarding</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {cropCycles.map((cycle) => (
            <Card key={cycle.id}>
              <CardHeader
                title={`${cycle.crop.charAt(0).toUpperCase() + cycle.crop.slice(1)}${cycle.variety ? ` — ${cycle.variety}` : ''}`}
                description={`Sowing / Transplanting: ${cycle.sowingDate}`}
                action={<StatusBadge tone="success">Active (Demo)</StatusBadge>}
              />
              <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                Soil: {cycle.soilType ?? 'Not specified'} • Irrigation:{' '}
                {cycle.irrigationMethod ?? 'Not specified'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/crop-cycles/${cycle.id}`}>
                  <Button variant="outline">View Details</Button>
                </Link>
                <Link href="/scouting">
                  <Button variant="secondary">Weekly Scouting</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
