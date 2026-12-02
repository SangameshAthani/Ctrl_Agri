'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import {
  CropCycleSchema,
  type CropCycleRecord,
} from '@/lib/schemas/onboarding';
import {
  saveDemoState,
  type DemoWorkspaceState,
} from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';
import {
  CROP_CATALOG,
  IRRIGATION_METHODS,
  SOIL_TYPES,
  type IrrigationMethod,
  type SoilType,
  type SupportedCrop,
} from '@/types/crop';

const SOIL_OPTIONS = [
  { value: '', label: 'Select soil type (if known)' },
  ...SOIL_TYPES.map((s) => ({
    value: s,
    label: s
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' / '),
  })),
];

const IRRIGATION_OPTIONS = [
  { value: '', label: 'Select irrigation method (if known)' },
  ...IRRIGATION_METHODS.map((m) => ({
    value: m,
    label: m.charAt(0).toUpperCase() + m.slice(1),
  })),
];

function EditCropCycleForm({
  cycle,
  state,
}: {
  cycle: CropCycleRecord;
  state: DemoWorkspaceState;
}) {
  const router = useRouter();
  const [crop, setCrop] = useState<SupportedCrop>(cycle.crop);
  const [variety, setVariety] = useState(cycle.variety ?? '');
  const [sowingDate, setSowingDate] = useState(cycle.sowingDate);
  const [soilType, setSoilType] = useState<string>(cycle.soilType ?? '');
  const [irrigationMethod, setIrrigationMethod] = useState<string>(
    cycle.irrigationMethod ?? '',
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError(null);

    const parsed = CropCycleSchema.safeParse({
      id: cycle.id,
      farmId: cycle.farmId,
      crop,
      variety: variety.trim() || undefined,
      sowingDate,
      soilType: soilType ? (soilType as SoilType) : undefined,
      irrigationMethod: irrigationMethod
        ? (irrigationMethod as IrrigationMethod)
        : undefined,
    });

    if (!parsed.success) {
      const fieldMap: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!fieldMap[key]) fieldMap[key] = issue.message;
      }
      setErrors(fieldMap);
      return;
    }

    setErrors({});
    const updatedCycles = state.cropCycles.map((c) =>
      c.id === cycle.id ? parsed.data : c,
    );

    const res = saveDemoState({
      ...state,
      cropCycles: updatedCycles,
    });

    if (!res.ok) {
      setSaveError(res.error);
      return;
    }

    notifyDemoStoreChanged();
    router.push(`/crop-cycles/${cycle.id}`);
  }

  return (
    <Card>
      <CardHeader
        title="Update Crop Cycle Details"
        description="Changes to sowing date automatically recalculate Days After Sowing (DAS) and stage care tasks."
      />
      {saveError && (
        <div className="mt-4">
          <ErrorState description={saveError} />
        </div>
      )}
      <form className="mt-5 space-y-5" onSubmit={handleSubmit} noValidate>
        <Select
          label="Crop *"
          value={crop}
          onChange={(e) => setCrop(e.target.value as SupportedCrop)}
          options={CROP_CATALOG.map((item) => ({
            value: item.id,
            label: item.label,
          }))}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Variety (if known)"
            value={variety}
            onChange={(e) => setVariety(e.target.value)}
            placeholder="e.g., Arka Rakshak, Swarna, Bt Hybrid"
          />
          <Input
            label="Sowing or Transplanting Date *"
            type="date"
            value={sowingDate}
            onChange={(e) => setSowingDate(e.target.value)}
            error={errors.sowingDate}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Soil Type (if known)"
            value={soilType}
            onChange={(e) => setSoilType(e.target.value)}
            options={SOIL_OPTIONS}
          />
          <Select
            label="Irrigation Method (if known)"
            value={irrigationMethod}
            onChange={(e) => setIrrigationMethod(e.target.value)}
            options={IRRIGATION_OPTIONS}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
          <Link href={`/crop-cycles/${cycle.id}`}>
            <Button type="button" variant="outline">
              Back to Details
            </Button>
          </Link>
          <Button type="submit" variant="primary" size="lg">
            Save Changes
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function EditCropCycleView() {
  const params = useParams<{ cycleId: string }>();
  const cycleId = params?.cycleId ?? '';
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;
  const cycle = state?.cropCycles.find((c) => c.id === cycleId) ?? null;

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Crop Cycles', href: '/crop-cycles' },
          { label: cycleId, href: `/crop-cycles/${cycleId}` },
          { label: 'Edit' },
        ]}
        title={`Edit Crop Cycle (${cycleId})`}
        description="Update variety, sowing/transplanting date, soil type, or irrigation method."
      />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading crop cycle editor..." />
      ) : !state || !cycle ? (
        <EmptyState
          title="Crop cycle not found"
          description="This crop cycle could not be found in your farm workspace."
          action={
            <Link href="/crop-cycles">
              <Button variant="outline">Back to Crop Cycles</Button>
            </Link>
          }
        />
      ) : (
        <EditCropCycleForm
          key={`${cycle.id}-${cycle.sowingDate}`}
          cycle={cycle}
          state={state}
        />
      )}
    </>
  );
}
