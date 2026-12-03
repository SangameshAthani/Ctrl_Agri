'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ListenButton } from '@/components/ui/ListenButton';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  buildCropCultivationBlueprint,
  type CropCultivationBlueprint,
} from '@/lib/agronomy-dataset';
import { getTodayIsoDate } from '@/lib/agronomy/das';
import { CropCycleSchema, FarmSchema } from '@/lib/schemas/onboarding';
import {
  createDemoId,
  saveDemoState,
  type TaskReminderState,
} from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';
import {
  AREA_UNITS,
  CROP_CATALOG,
  IRRIGATION_METHODS,
  SOIL_TYPES,
  type AreaUnit,
  type IrrigationMethod,
  type SoilType,
  type SupportedCrop,
} from '@/types/crop';

const SOIL_OPTIONS = [
  { value: '', label: 'Select soil type (or auto-match dataset recommendation)' },
  ...SOIL_TYPES.map((s) => ({
    value: s,
    label: s
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' / '),
  })),
];

const IRRIGATION_OPTIONS = [
  { value: '', label: 'Select irrigation method (or dataset recommendation)' },
  ...IRRIGATION_METHODS.map((m) => ({
    value: m,
    label: m.charAt(0).toUpperCase() + m.slice(1),
  })),
];

const KARNATAKA_DISTRICTS = [
  'Bagalkot',
  'Ballari',
  'Belagavi',
  'Bengaluru Rural',
  'Bengaluru Urban',
  'Bidar',
  'Chamarajanagar',
  'Chikkaballapur',
  'Chikkamagaluru',
  'Chitradurga',
  'Dakshina Kannada',
  'Davanagere',
  'Dharwad',
  'Gadag',
  'Hassan',
  'Haveri',
  'Kalaburagi',
  'Kodagu',
  'Kolar',
  'Koppal',
  'Mandya',
  'Mysuru',
  'Raichur',
  'Ramanagara',
  'Shivamogga',
  'Tumakuru',
  'Udupi',
  'Uttara Kannada',
  'Vijayapura',
  'Yadgir',
] as const;

export default function NewCropCyclePage() {
  const router = useRouter();
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;

  const [selectedCropOverride, setCrop] = useState<SupportedCrop | null>(null);
  const crop: SupportedCrop =
    selectedCropOverride ?? state?.onboardingDraft?.cycle?.crop ?? 'tomato';
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [cropSearch, setCropSearch] = useState('');
  const [variety, setVariety] = useState('');
  const [sowingDate, setSowingDate] = useState('');
  const [district, setDistrict] = useState('');
  const [soilType, setSoilType] = useState('');
  const [irrigationMethod, setIrrigationMethod] = useState('');
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [newFarmName, setNewFarmName] = useState('Main Field');
  const [farmAreaInput, setFarmAreaInput] = useState('2.5');
  const [farmAreaUnit, setFarmAreaUnit] = useState<AreaUnit>('acres');
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const effectiveSowingDate =
    sowingDate || (snapshot.hydrated ? getTodayIsoDate() : '');

  const selectedExistingFarm = useMemo(() => {
    if (!state || state.farms.length === 0) return null;
    return (
      state.farms.find((f) => f.id === selectedFarmId) ?? state.farms[0] ?? null
    );
  }, [state, selectedFarmId]);

  const effectiveDistrict =
    district.trim() || state?.profile?.district?.trim() || 'Haveri';
  const effectiveArea =
    Number(farmAreaInput) > 0
      ? Number(farmAreaInput)
      : selectedExistingFarm?.area ?? 2.5;
  const effectiveAreaUnit: AreaUnit =
    farmAreaUnit || selectedExistingFarm?.areaUnit || 'acres';

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of CROP_CATALOG) {
      set.add(item.category);
    }
    return ['ALL', ...Array.from(set)];
  }, []);

  const filteredCrops = useMemo(() => {
    const q = cropSearch.trim().toLowerCase();
    return CROP_CATALOG.filter((item) => {
      const catMatch =
        categoryFilter === 'ALL' || item.category === categoryFilter;
      const searchMatch =
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.karnatakaRegions.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return catMatch && searchMatch;
    });
  }, [categoryFilter, cropSearch]);

  // Live instant blueprint preview from Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv
  const liveBlueprint: CropCultivationBlueprint = useMemo(() => {
    return buildCropCultivationBlueprint({
      crop,
      district: effectiveDistrict,
      soilType: soilType || undefined,
      irrigationMethod: irrigationMethod || undefined,
      sowingDate: effectiveSowingDate || undefined,
      area: effectiveArea,
      areaUnit: effectiveAreaUnit,
    });
  }, [
    crop,
    effectiveDistrict,
    soilType,
    irrigationMethod,
    effectiveSowingDate,
    effectiveArea,
    effectiveAreaUnit,
  ]);

  async function handleSaveCycle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!state || isSaving) return;
    setSaveError(null);

    const parsedAreaNum = Number(farmAreaInput);
    if (!Number.isFinite(parsedAreaNum) || parsedAreaNum <= 0) {
      setErrors({ farm: 'Please enter a valid positive farm acreage/area.' });
      return;
    }

    let farmId = selectedExistingFarm?.id ?? '';
    let nextFarms = state.farms;

    if (!farmId) {
      const candidateFarmId = createDemoId('farm');
      const farmParsed = FarmSchema.safeParse({
        id: candidateFarmId,
        name: newFarmName.trim() || 'Main Field',
        area: parsedAreaNum,
        areaUnit: effectiveAreaUnit,
      });
      if (!farmParsed.success) {
        setErrors({ farm: 'Please enter a valid farm name and positive area.' });
        return;
      }
      farmId = candidateFarmId;
      nextFarms = [...state.farms, farmParsed.data];
    } else {
      // Update existing farm area if farmer adjusted acreage in this form
      nextFarms = state.farms.map((f) =>
        f.id === farmId
          ? { ...f, area: parsedAreaNum, areaUnit: effectiveAreaUnit }
          : f,
      );
    }

    setIsSaving(true);
    let finalBlueprint: CropCultivationBlueprint = liveBlueprint;

    try {
      const res = await fetch('/api/crop-cycles/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crop,
          district: effectiveDistrict,
          state: 'Karnataka',
          soilType: soilType || undefined,
          irrigationMethod: irrigationMethod || undefined,
          sowingDate: effectiveSowingDate,
          area: parsedAreaNum,
          areaUnit: effectiveAreaUnit,
          enhanceWithGemini: true,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          blueprint?: CropCultivationBlueprint;
        };
        if (json.blueprint) {
          finalBlueprint = json.blueprint;
        }
      }
    } catch {
      // Proceed with deterministic dataset blueprint
    } finally {
      setIsSaving(false);
    }

    const cycleId = createDemoId('cycle');
    const parsed = CropCycleSchema.safeParse({
      id: cycleId,
      farmId,
      crop,
      variety: variety.trim() || undefined,
      sowingDate: effectiveSowingDate,
      soilType: soilType ? (soilType as SoilType) : undefined,
      irrigationMethod: irrigationMethod
        ? (irrigationMethod as IrrigationMethod)
        : undefined,
      district: effectiveDistrict,
      areaOverride: parsedAreaNum,
      areaUnitOverride: effectiveAreaUnit,
      cultivationBlueprint: finalBlueprint,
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

    // Automatically schedule proactive dataset preventive & NPK tasks into taskReminders
    const existingTaskIds = new Set(state.taskReminders.map((r) => r.taskId));
    const newProactiveReminders: TaskReminderState[] =
      finalBlueprint.proactivePreventiveTasks
        .filter((t) => !existingTaskIds.has(t.id))
        .map((t) => ({
          taskId: t.id,
          completed: false,
          reminderDate: t.dueDateIso || effectiveSowingDate,
          snoozedCount: 0,
          updatedAt: new Date().toISOString(),
        }));

    const nextProfile = state.profile
      ? {
          ...state.profile,
          district: effectiveDistrict || state.profile.district,
          state: state.profile.state || 'Karnataka',
        }
      : null;

    setErrors({});
    const res = saveDemoState({
      ...state,
      profile: nextProfile,
      farms: nextFarms,
      cropCycles: [...state.cropCycles, parsed.data],
      taskReminders: [...state.taskReminders, ...newProactiveReminders],
      onboardingCompleted: Boolean(nextProfile),
      isDemoSample: false,
    });

    if (!res.ok) {
      setSaveError(res.error);
      return;
    }

    notifyDemoStoreChanged();
    router.push(`/crop-cycles/${cycleId}`);
  }

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Crop Cycles', href: '/crop-cycles' },
          { label: 'Create Crop Cycle & Blueprint' },
        ]}
        title="Add Farm Crop & Generate Karnataka Cultivation Blueprint"
        description="Select from 42 Karnataka crops, enter your district, acreage, sowing date, and soil type to generate a complete Regional Suitability, Irrigation, Acreage-Scaled NPK Fertilizer, and Proactive Disease Prevention Plan."
      />

      {saveError && <ErrorState description={saveError} />}

      {!snapshot.hydrated ? (
        <LoadingState label="Loading Karnataka Agronomy Knowledge Base..." />
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="1. Select Crop, Farm District & Acreage"
              description="Grounded in Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv (72 agronomic records across all Karnataka agro-climatic zones)."
              action={
                <StatusBadge tone="success">
                  40 Canonical Crops • 72 Records
                </StatusBadge>
              }
            />
            <form
              className="mt-5 space-y-5"
              onSubmit={(e) => void handleSaveCycle(e)}
              noValidate
            >
              {/* Farm & Acreage + District Row */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {state && state.farms.length > 0 ? (
                  <Select
                    label="Farm Plot *"
                    value={selectedFarmId || state.farms[0].id}
                    onChange={(e) => {
                      const fId = e.target.value;
                      setSelectedFarmId(fId);
                      const f = state.farms.find((item) => item.id === fId);
                      if (f) {
                        setFarmAreaInput(String(f.area));
                        setFarmAreaUnit(f.areaUnit);
                      }
                    }}
                    options={state.farms.map((f) => ({
                      value: f.id,
                      label: `${f.name} (${f.area} ${f.areaUnit})`,
                    }))}
                  />
                ) : (
                  <Input
                    label="Farm Plot Name *"
                    value={newFarmName}
                    onChange={(e) => setNewFarmName(e.target.value)}
                    error={errors.farm}
                  />
                )}

                <Input
                  label="Crop Area / Acreage *"
                  type="text"
                  inputMode="decimal"
                  value={farmAreaInput}
                  onChange={(e) => setFarmAreaInput(e.target.value)}
                  hint={`Scaled: ${liveBlueprint.fertilizerPlan.areaInHectares} ha (${liveBlueprint.fertilizerPlan.areaInAcres} acres)`}
                />

                <Select
                  label="Area Unit *"
                  value={farmAreaUnit}
                  onChange={(e) => setFarmAreaUnit(e.target.value as AreaUnit)}
                  options={AREA_UNITS.map((u) => ({
                    value: u,
                    label: u.charAt(0).toUpperCase() + u.slice(1),
                  }))}
                />

                <Select
                  label="Karnataka District / Region *"
                  value={effectiveDistrict}
                  onChange={(e) => setDistrict(e.target.value)}
                  options={[
                    ...KARNATAKA_DISTRICTS.map((d) => ({
                      value: d,
                      label: `${d}, Karnataka`,
                    })),
                  ]}
                />
              </div>

              {/* Crop Category Filter & Search */}
              <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[var(--color-ink)]">
                      Choose Karnataka Crop ({filteredCrops.length} shown) *
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      Filter by crop category or search by crop name or Karnataka district.
                    </p>
                  </div>
                  <div className="w-full sm:w-64">
                    <Input
                      label="Search Crop or District"
                      placeholder="e.g., Coffee, Arecanut, Byadgi, Ragi..."
                      value={cropSearch}
                      onChange={(e) => setCropSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        categoryFilter === cat
                          ? 'border-[var(--color-forest-900)] bg-[var(--color-forest-900)] text-white'
                          : 'border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-leaf-50)]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="max-h-72 overflow-y-auto pr-1">
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredCrops.map((item) => {
                      const selected = crop === item.id;
                      return (
                        <label
                          key={item.id}
                          className={`flex cursor-pointer flex-col justify-between rounded-[var(--radius-md)] border p-3 transition-colors ${
                            selected
                              ? 'border-2 border-[var(--color-forest-700)] bg-[var(--color-leaf-50)]'
                              : 'border-[var(--color-border-strong)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)]'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <span className="flex items-center gap-2">
                                <input
                                  type="radio"
                                  name="crop"
                                  value={item.id}
                                  checked={selected}
                                  onChange={() => setCrop(item.id)}
                                  className="h-4 w-4 accent-[var(--color-forest-900)]"
                                />
                                <span className="text-sm font-bold text-[var(--color-ink)]">
                                  {item.label}
                                </span>
                              </span>
                              <span className="rounded bg-[var(--color-surface-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-forest-900)]">
                                {item.category}
                              </span>
                            </div>
                            <p className="mt-1 pl-6 text-[11px] text-[var(--color-ink-muted)]">
                              Duration: {item.typicalCycleDays}
                            </p>
                            <p className="mt-0.5 pl-6 text-[11px] text-[var(--color-ink-subtle)]">
                              Belt: {item.karnatakaRegions}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Input
                  label="Variety / Cultivar (Optional)"
                  placeholder="e.g., Byadgi Kaddi, Arka Rakshak, Arabica"
                  value={variety}
                  onChange={(e) => setVariety(e.target.value)}
                />
                <Input
                  label="Sowing or Planting Date *"
                  type="date"
                  value={effectiveSowingDate}
                  onChange={(e) => setSowingDate(e.target.value)}
                  error={errors.sowingDate}
                />
                <Select
                  label="Soil Type"
                  value={soilType}
                  onChange={(e) => setSoilType(e.target.value)}
                  options={SOIL_OPTIONS}
                />
                <Select
                  label="Irrigation Method"
                  value={irrigationMethod}
                  onChange={(e) => setIrrigationMethod(e.target.value)}
                  options={IRRIGATION_OPTIONS}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
                <Link href="/crop-cycles">
                  <Button type="button" variant="outline">
                    Back to Crop Cycles
                  </Button>
                </Link>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={isSaving}
                >
                  {isSaving
                    ? 'Synthesizing Blueprint & Saving...'
                    : 'Save Crop & Activate Cultivation Blueprint'}
                </Button>
              </div>
            </form>
          </Card>

          {/* LIVE PREVIEW OF THE 4-PART KARNATAKA FARM & CROP CULTIVATION BLUEPRINT */}
          <Card>
            <CardHeader
              title={`Live Cultivation Blueprint Preview: ${liveBlueprint.canonicalCropName}`}
              description={`Automatically generated from Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv for ${effectiveDistrict}, Karnataka (${effectiveArea} ${effectiveAreaUnit} / ${liveBlueprint.fertilizerPlan.areaInHectares} ha)`}
              action={
                <StatusBadge
                  tone={
                    liveBlueprint.regionalSuitability.suitabilityStatus ===
                    'Optimal Match'
                      ? 'success'
                      : 'info'
                  }
                >
                  {liveBlueprint.regionalSuitability.suitabilityStatus}
                </StatusBadge>
              }
            />

            <div className="mt-4 space-y-5">
              {/* Bilingual Executive Summary */}
              <div className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--color-leaf-100)] bg-[var(--color-leaf-50)] p-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-forest-900)]">
                      Agronomic Summary (English)
                    </p>
                    <ListenButton
                      lang="en"
                      text={liveBlueprint.bilingualSummary.en}
                    />
                  </div>
                  <p className="mt-1 text-xs leading-5 text-[var(--color-ink)]">
                    {liveBlueprint.bilingualSummary.en}
                  </p>
                </div>
                <div className="border-t border-[var(--color-border)] pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-forest-900)]">
                      ಕೃಷಿ ನೀಲನಕ್ಷೆ ಸಾರಾಂಶ (ಕನ್ನಡ / Kannada)
                    </p>
                    <ListenButton
                      lang="kn"
                      text={liveBlueprint.bilingualSummary.kn}
                    />
                  </div>
                  <p className="mt-1 text-xs leading-5 text-[var(--color-ink)]">
                    {liveBlueprint.bilingualSummary.kn}
                  </p>
                </div>
              </div>

              {/* Section 1: Regional & Soil Suitability Check */}
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                    1. Regional &amp; Soil Suitability Check ({effectiveDistrict})
                  </h3>
                  <StatusBadge
                    tone={
                      liveBlueprint.regionalSuitability.isDistrictPrimaryMatch
                        ? 'success'
                        : 'warning'
                    }
                  >
                    {liveBlueprint.regionalSuitability.isDistrictPrimaryMatch
                      ? 'Primary Karnataka Belt Match'
                      : 'Secondary / Managed Zone'}
                  </StatusBadge>
                </div>
                <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded bg-[var(--color-surface)] p-2.5">
                    <p className="font-semibold text-[var(--color-ink-subtle)]">
                      Recommended Karnataka Regions
                    </p>
                    <p className="mt-0.5 font-bold text-[var(--color-ink)]">
                      {liveBlueprint.regionalSuitability.recommendedRegions}
                    </p>
                  </div>
                  <div className="rounded bg-[var(--color-surface)] p-2.5">
                    <p className="font-semibold text-[var(--color-ink-subtle)]">
                      Season &amp; Crop Duration
                    </p>
                    <p className="mt-0.5 font-bold text-[var(--color-ink)]">
                      {liveBlueprint.regionalSuitability.recommendedSeasons} ({liveBlueprint.regionalSuitability.cropDurationDays} days)
                    </p>
                  </div>
                  <div className="rounded bg-[var(--color-surface)] p-2.5">
                    <p className="font-semibold text-[var(--color-ink-subtle)]">
                      Recommended Soil &amp; Target pH
                    </p>
                    <p className="mt-0.5 font-bold text-[var(--color-ink)]">
                      {liveBlueprint.regionalSuitability.recommendedSoilTypes} (pH {liveBlueprint.regionalSuitability.optimalSoilPh})
                    </p>
                  </div>
                  <div className="rounded bg-[var(--color-surface)] p-2.5">
                    <p className="font-semibold text-[var(--color-ink-subtle)]">
                      Optimal Climate Envelope
                    </p>
                    <p className="mt-0.5 font-bold text-[var(--color-ink)]">
                      {liveBlueprint.regionalSuitability.optimalTempC}°C • {liveBlueprint.regionalSuitability.optimalHumidityPct} RH
                    </p>
                  </div>
                </div>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-[var(--color-ink-muted)]">
                  {liveBlueprint.regionalSuitability.adjustmentsAndNotes.map(
                    (note, idx) => (
                      <li key={idx}>{note}</li>
                    ),
                  )}
                </ul>
              </div>

              {/* Section 2: Complete Cultivation & Irrigation Schedule */}
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                    2. Complete Cultivation &amp; Irrigation Schedule
                  </h3>
                  <StatusBadge tone="info">
                    Total Water: {liveBlueprint.irrigationPlan.waterRequirementMm} mm
                  </StatusBadge>
                </div>
                <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded bg-[var(--color-surface)] p-2.5">
                    <p className="font-semibold text-[var(--color-ink-subtle)]">
                      Recommended Irrigation Method
                    </p>
                    <p className="mt-0.5 font-bold text-[var(--color-ink)]">
                      {liveBlueprint.irrigationPlan.recommendedMethod}
                    </p>
                  </div>
                  <div className="rounded bg-[var(--color-surface)] p-2.5">
                    <p className="font-semibold text-[var(--color-ink-subtle)]">
                      Watering Schedule Plan
                    </p>
                    <p className="mt-0.5 font-bold text-[var(--color-ink)]">
                      {liveBlueprint.irrigationPlan.wateringSchedulePlan}
                    </p>
                  </div>
                  <div className="rounded bg-[var(--color-surface)] p-2.5">
                    <p className="font-semibold text-[var(--color-ink-subtle)]">
                      Critical Irrigation Stages
                    </p>
                    <p className="mt-0.5 font-bold text-[var(--color-forest-900)]">
                      {liveBlueprint.irrigationPlan.criticalIrrigationStages.join(', ')}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 text-xs text-[var(--color-ink-muted)]">
                  <strong>Disease Watering Adjustment Safeguard:</strong>{' '}
                  {liveBlueprint.irrigationPlan.diseaseWateringAdjustment}
                </p>
              </div>

              {/* Section 3: Exact Fertilizer & NPK Schedule Scaled to Entered Acreage */}
              <div className="rounded-[var(--radius-lg)] border-2 border-[var(--color-forest-700)] bg-[var(--color-surface)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                      3. Exact Fertilizer &amp; NPK Schedule Scaled to {effectiveArea} {effectiveAreaUnit} ({liveBlueprint.fertilizerPlan.areaInHectares} ha)
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                      Dataset NPK Guidance: {liveBlueprint.fertilizerPlan.rawDatasetGuidance}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge tone="neutral">
                      Per Hectare: {liveBlueprint.fertilizerPlan.perHectareTargetKg.n}:
                      {liveBlueprint.fertilizerPlan.perHectareTargetKg.p}:
                      {liveBlueprint.fertilizerPlan.perHectareTargetKg.k} kg/ha
                    </StatusBadge>
                    <StatusBadge tone="success">
                      Your Farm Total: {liveBlueprint.fertilizerPlan.totalForFarmAreaKg.n}N :{' '}
                      {liveBlueprint.fertilizerPlan.totalForFarmAreaKg.p}P :{' '}
                      {liveBlueprint.fertilizerPlan.totalForFarmAreaKg.k}K kg
                    </StatusBadge>
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {liveBlueprint.fertilizerPlan.splitSchedule.map((split, i) => (
                    <div
                      key={i}
                      className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs"
                    >
                      <p className="font-bold text-[var(--color-forest-900)]">
                        {split.stageLabel}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--color-ink-muted)]">
                        {split.timingGuidance}
                      </p>
                      <div className="mt-2 rounded bg-[var(--color-surface)] p-2">
                        <p className="font-bold text-[var(--color-ink)]">
                          For Your {effectiveArea} {effectiveAreaUnit}:{' '}
                          {split.forFarmAreaKg.n} kg N • {split.forFarmAreaKg.p} kg P •{' '}
                          {split.forFarmAreaKg.k} kg K
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--color-ink-subtle)]">
                          (Per ha rate: {split.perHectareKg.n}:{split.perHectareKg.p}:
                          {split.perHectareKg.k} kg/ha)
                        </p>
                        <p className="mt-1 text-[11px] font-semibold text-[var(--color-forest-800)]">
                          Commercial equiv: ~{split.commercialBagEstimateForFarm.ureaKg} kg Urea, ~
                          {split.commercialBagEstimateForFarm.dapKg} kg DAP, ~
                          {split.commercialBagEstimateForFarm.mopKg} kg MOP
                        </p>
                      </div>
                      <p className="mt-2 leading-4 text-[var(--color-ink-muted)]">
                        {split.applicationInstructions}
                      </p>
                    </div>
                  ))}
                </div>

                <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-[var(--color-ink-muted)]">
                  {liveBlueprint.fertilizerPlan.micronutrientAndOrganicNotes.map(
                    (note, idx) => (
                      <li key={idx}>{note}</li>
                    ),
                  )}
                </ul>
              </div>

              {/* Section 4: Proactive Disease & Weather Watchlist */}
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
                <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                  4. Proactive Karnataka Disease &amp; Weather Watchlist (Auto-Scheduled into Care Plan)
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {liveBlueprint.diseaseWatchlist.map((d) => (
                    <div
                      key={d.recordId}
                      className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-[var(--color-ink)]">
                          {d.diseaseName} ({d.pathogenType})
                        </p>
                        <StatusBadge tone="warning">
                          {d.severityRiskLevel} Risk [{d.recordId}]
                        </StatusBadge>
                      </div>
                      <p className="mt-1 text-[11px] italic text-[var(--color-ink-subtle)]">
                        Causal Agent: {d.causalAgent} • Parts: {d.affectedPlantParts}
                      </p>
                      <p className="mt-1.5 text-[var(--color-ink)]">
                        <strong>Weather Trigger:</strong> {d.triggerWeatherConditions}
                      </p>
                      <p className="mt-1 text-[var(--color-ink)]">
                        <strong>Preventive Action:</strong> {d.preventiveMeasures}
                      </p>
                      <p className="mt-1 text-[var(--color-forest-900)]">
                        <strong>Organic Bio-Shield:</strong> {d.organicBioSolution}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
