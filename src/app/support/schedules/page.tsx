'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { getCropScheduleReference } from '@/lib/agronomy/schedules';
import { CROP_CATALOG, type SupportedCrop } from '@/types/crop';

export default function AgronomyScheduleManagementPage() {
  const [selectedCrop, setSelectedCrop] = useState<SupportedCrop>('tomato');
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const schedule = getCropScheduleReference(selectedCrop);

  return (
    <AppShell workspace="support">
      <PageHeader
        breadcrumbs={[
          { label: 'Support Workspace' },
          { label: 'Agronomy Schedules' },
        ]}
        title="Agronomy Schedule Management"
        description="Author, review, and publish validated crop-care schedules for tomato, rice, and cotton."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="success">Agronomy Registry</StatusBadge>
            <StatusBadge tone="neutral">Support / Agronomy</StatusBadge>
          </div>
        }
      />

      <Alert tone="info" title="Validated Agronomy Schedules">
        Only validated schedules are promoted from draft to farmer-facing care
        plans.
      </Alert>

      {draftNotice && (
        <Alert tone="success" title="Draft Schedule Initialized">
          {draftNotice}
        </Alert>
      )}

      <Card>
        <CardHeader
          title="Stage-Based DAS Schedules"
          description={schedule.sourceLabel}
          action={
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() =>
                  setDraftNotice(
                    `Created new draft revision for ${selectedCrop.toUpperCase()} (${schedule.stages.length} DAS growth stages).`,
                  )
                }
              >
                Create Draft Schedule
              </Button>
              <Link href="/support/review-queue">
                <Button variant="outline">Expert Review Queue</Button>
              </Link>
            </div>
          }
        />

        <div className="mt-4 max-w-xs">
          <Select
            label="Inspect Crop Schedule"
            value={selectedCrop}
            onChange={(e) => {
              setSelectedCrop(e.target.value as SupportedCrop);
              setDraftNotice(null);
            }}
            options={CROP_CATALOG.map((c) => ({
              value: c.id,
              label: `${c.label} (${c.typicalCycleDays})`,
            }))}
          />
        </div>

        <ul className="mt-4 space-y-2.5">
          {schedule.stages.map((stage) => (
            <li
              key={stage.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 text-sm"
            >
              <div>
                <p className="font-bold text-[var(--color-ink)]">
                  {stage.label} ({stage.minDas}–{stage.maxDas} DAS)
                </p>
                <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                  {stage.summary}
                </p>
              </div>
              <StatusBadge tone="success">Reviewed Stage</StatusBadge>
            </li>
          ))}
        </ul>
      </Card>
    </AppShell>
  );
}
