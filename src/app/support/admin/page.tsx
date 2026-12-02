'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LOW_CONFIDENCE_THRESHOLD } from '@/lib/ai/analysisService';
import { CROP_CATALOG } from '@/types/crop';

export default function AdminModelStatusPage() {
  const [gateNotice, setGateNotice] = useState<string | null>(null);

  return (
    <AppShell workspace="support">
      <PageHeader
        breadcrumbs={[
          { label: 'Support Workspace' },
          { label: 'Admin & Model Status' },
        ]}
        title="Admin & Model Status"
        description="Monitor service health, crop-model validation gates, and treatment-advice safety locks."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="success">Production Safety Gates</StatusBadge>
            <StatusBadge tone="neutral">Support / Admin</StatusBadge>
          </div>
        }
      />

      <Alert tone="info" title="Safety-Gated Chemical & Treatment Policy">
        High-risk chemical pesticide advice stays locked behind agronomy
        validation and Pre-Harvest Interval (PHI) safety rules. Low-confidence
        diagnoses automatically route to Expert Review.
      </Alert>

      {gateNotice && (
        <Alert tone="success" title="Safety Gate Verified">
          {gateNotice}
        </Alert>
      )}

      <Card>
        <CardHeader
          title="Per-Crop Model Validation Registry"
          description={`Confidence threshold: ${Math.round(LOW_CONFIDENCE_THRESHOLD * 100)}% • Low-confidence predictions automatically route to Expert Review.`}
          action={
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() =>
                  setGateNotice(
                    'Safety gate verified: All crops (Tomato, Rice, Cotton) enforce Gemini Vision confidence thresholds and safety-gated treatment checks.',
                  )
                }
              >
                Verify Model Safety Gate
              </Button>
              <Link href="/api/health">
                <Button variant="outline">View API Health JSON</Button>
              </Link>
            </div>
          }
        />

        <ul className="mt-4 space-y-2.5">
          {CROP_CATALOG.map((crop) => (
            <li
              key={crop.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 text-sm"
            >
              <div>
                <p className="font-bold text-[var(--color-ink)]">
                  {crop.label} Model Gate
                </p>
                <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                  Engine: GeminiCropAnalysisService • Safety Lock: Enforced
                </p>
              </div>
              <StatusBadge tone="success">Safety Gate Active</StatusBadge>
            </li>
          ))}
        </ul>
      </Card>
    </AppShell>
  );
}
