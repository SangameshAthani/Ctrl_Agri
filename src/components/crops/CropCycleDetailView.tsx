'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ListenButton } from '@/components/ui/ListenButton';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable, type TableColumn } from '@/components/ui/Table';
import {
  buildCropCultivationBlueprint,
  getCropMetadataById,
  type CropCultivationBlueprint,
} from '@/lib/agronomy-dataset';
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
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';
import type { WeatherAdvisoryResponse } from '@/lib/weather/weatherService';

const STAGE_COLUMNS: readonly TableColumn<GrowthStageWindow>[] = [
  {
    key: 'label',
    header: 'Growth Stage',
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
    header: 'Agronomic Focus',
    render: (row) => (
      <span className="text-[var(--color-ink-muted)]">{row.summary}</span>
    ),
  },
];

export function CropCycleDetailView({ cycleId }: { cycleId: string }) {
  const snapshot = useDemoWorkspace();
  const [visitDate, setVisitDate] = useState('');
  const [weatherAdvisory, setWeatherAdvisory] =
    useState<WeatherAdvisoryResponse | null>(null);

  const state = snapshot.ok ? snapshot.data : null;
  const cycle = state?.cropCycles.find((c) => c.id === cycleId) ?? null;
  const farm = cycle
    ? state?.farms.find((f) => f.id === cycle.farmId) ?? null
    : null;

  const effectiveVisitDate = snapshot.hydrated
    ? visitDate || getTodayIsoDate()
    : '';
  const dasResult =
    cycle && effectiveVisitDate
      ? calculateDaysAfterSowing(cycle.sowingDate, effectiveVisitDate)
      : null;

  const profileDistrict =
    cycle?.district || state?.profile?.district || 'Haveri';
  const profileState = state?.profile?.state || 'Karnataka';
  const profileLat = state?.profile?.coordinates?.latitude;
  const profileLon = state?.profile?.coordinates?.longitude;
  const activeCrop = cycle?.crop ?? 'tomato';
  const activeDas = dasResult?.status === 'valid' ? dasResult.das : undefined;
  const hasCycle = Boolean(cycle);

  useEffect(() => {
    if (!snapshot.hydrated || !hasCycle) return;
    let cancelled = false;
    fetch('/api/weather', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        district: profileDistrict,
        state: profileState,
        latitude: profileLat,
        longitude: profileLon,
        crop: activeCrop,
        das: activeDas,
      }),
    })
      .then((res) => res.json() as Promise<WeatherAdvisoryResponse>)
      .then((data) => {
        if (!cancelled) setWeatherAdvisory(data);
      })
      .catch(() => {
        // ignore network error; badge falls back cleanly
      });
    return () => {
      cancelled = true;
    };
  }, [
    snapshot.hydrated,
    hasCycle,
    profileDistrict,
    profileState,
    profileLat,
    profileLon,
    activeCrop,
    activeDas,
  ]);

  const blueprint: CropCultivationBlueprint | null = cycle
    ? buildCropCultivationBlueprint({
        crop: cycle.crop,
        district: profileDistrict,
        soilType: cycle.soilType,
        irrigationMethod: cycle.irrigationMethod,
        sowingDate: cycle.sowingDate,
        area: cycle.areaOverride ?? farm?.area ?? 2,
        areaUnit: cycle.areaUnitOverride ?? farm?.areaUnit ?? 'acres',
        liveTempC: weatherAdvisory?.current?.temperatureC,
        liveHumidityPct: weatherAdvisory?.current?.relativeHumidityPct,
      })
    : null;

  if (!snapshot.hydrated) {
    return <LoadingState label="Loading crop cycle & cultivation blueprint..." />;
  }

  if (!cycle || !blueprint) {
    return (
      <>
        <PageHeader
          breadcrumbs={[
            { label: 'Dashboard', href: '/dashboard' },
            { label: 'Crop Cycles', href: '/crop-cycles' },
            { label: cycleId },
          ]}
          title="Crop Cycle Not Found"
          description="No matching crop cycle was found in your workspace."
        />
        <EmptyState
          title={`Cycle "${cycleId}" not found`}
          description="Create a new crop cycle to generate a complete Karnataka Farm & Crop Cultivation Blueprint."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/crop-cycles">
                <Button variant="outline">Back to Crop Cycles</Button>
              </Link>
              <Link href="/crop-cycles/new">
                <Button variant="primary">Add New Crop Cycle</Button>
              </Link>
            </div>
          }
        />
      </>
    );
  }

  const cropMeta = getCropMetadataById(cycle.crop);
  const stageEstimate =
    dasResult?.status === 'valid'
      ? estimateGrowthStage(cycle.crop, dasResult.das)
      : null;
  const schedule = getCropScheduleReference(cycle.crop);
  const lastReport =
    state?.weeklyReports
      .filter((r) => r.cycleId === cycle.id)
      .sort((a, b) => b.visitDate.localeCompare(a.visitDate))[0] ?? null;
  const latestVisit =
    state?.scoutingVisits
      .filter((v) => v.cycleId === cycle.id)
      .sort((a, b) => b.visitDate.localeCompare(a.visitDate))[0] ?? null;
  const latestAnalysis = latestVisit?.lastAnalysis ?? null;
  const nextScouting = getNextScheduledScoutingDate(
    cycle.sowingDate,
    lastReport?.visitDate ?? latestVisit?.visitDate,
    effectiveVisitDate,
  );
  const isLiveWeather = weatherAdvisory?.status === 'live';

  const displayArea = cycle.areaOverride ?? farm?.area ?? 2;
  const displayAreaUnit = cycle.areaUnitOverride ?? farm?.areaUnit ?? 'acres';

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Crop Cycles', href: '/crop-cycles' },
          { label: cropMeta.label },
        ]}
        title={`${cropMeta.label}${cycle.variety ? ` — ${cycle.variety}` : ''}`}
        description={`${farm ? farm.name : 'Farm Plot'} (${profileDistrict}, Karnataka) • ${formatAreaWithNormalized(displayArea, displayAreaUnit)} • ${cropMeta.category}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={`/crop-cycles/${cycle.id}/edit`}>
              <Button variant="outline">Edit Cycle</Button>
            </Link>
            <Link href="/maintenance-plan">
              <Button variant="secondary">My Care Plan</Button>
            </Link>
            <Link href="/scouting/capture">
              <Button variant="primary">Scan Leaf / Start Scouting</Button>
            </Link>
          </div>
        }
      />

      {/* Bilingual Blueprint Executive Summary */}
      <Card>
        <CardHeader
          title={`Karnataka Farm & Crop Cultivation Blueprint — ${blueprint.canonicalCropName}`}
          description={`Grounded in Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv • Scaled to ${displayArea} ${displayAreaUnit} (${blueprint.fertilizerPlan.areaInHectares} ha)`}
          action={
            <StatusBadge
              tone={
                blueprint.regionalSuitability.suitabilityStatus ===
                'Optimal Match'
                  ? 'success'
                  : 'info'
              }
            >
              {blueprint.regionalSuitability.suitabilityStatus}
            </StatusBadge>
          }
        />
        <div className="mt-4 grid gap-4 rounded-[var(--radius-lg)] border border-[var(--color-leaf-100)] bg-[var(--color-leaf-50)] p-4 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-forest-900)]">
                Blueprint Summary (English)
              </p>
              <ListenButton lang="en" text={blueprint.bilingualSummary.en} />
            </div>
            <p className="mt-1.5 text-sm leading-6 text-[var(--color-ink)]">
              {blueprint.bilingualSummary.en}
            </p>
          </div>
          <div className="border-t border-[var(--color-border)] pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-forest-900)]">
                ಕೃಷಿ ನೀಲನಕ್ಷೆ ಸಾರಾಂಶ (ಕನ್ನಡ / Kannada)
              </p>
              <ListenButton lang="kn" text={blueprint.bilingualSummary.kn} />
            </div>
            <p className="mt-1.5 text-sm leading-6 text-[var(--color-ink)]">
              {blueprint.bilingualSummary.kn}
            </p>
          </div>
        </div>
      </Card>

      {/* 1. Regional & Soil Suitability Check */}
      <Card>
        <CardHeader
          title={`1. Regional & Soil Suitability Check (${blueprint.regionalSuitability.districtProvided})`}
          description="Comparison of your farm's district and soil against Karnataka dataset parameters."
          action={
            <StatusBadge
              tone={
                blueprint.regionalSuitability.isDistrictPrimaryMatch
                  ? 'success'
                  : 'warning'
              }
            >
              {blueprint.regionalSuitability.isDistrictPrimaryMatch
                ? 'Primary Karnataka Belt'
                : 'Managed Microclimate Zone'}
            </StatusBadge>
          }
        />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
            <p className="font-semibold uppercase text-[var(--color-ink-subtle)]">
              Recommended Karnataka Belt
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--color-ink)]">
              {blueprint.regionalSuitability.recommendedRegions}
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
            <p className="font-semibold uppercase text-[var(--color-ink-subtle)]">
              Recommended Season &amp; Duration
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--color-ink)]">
              {blueprint.regionalSuitability.recommendedSeasons} ({blueprint.regionalSuitability.cropDurationDays} days)
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
            <p className="font-semibold uppercase text-[var(--color-ink-subtle)]">
              Ideal Soil &amp; Target pH
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--color-ink)]">
              {blueprint.regionalSuitability.recommendedSoilTypes} (pH {blueprint.regionalSuitability.optimalSoilPh})
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
            <p className="font-semibold uppercase text-[var(--color-ink-subtle)]">
              Optimal Temp &amp; Humidity
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--color-ink)]">
              {blueprint.regionalSuitability.optimalTempC}°C • {blueprint.regionalSuitability.optimalHumidityPct} RH
            </p>
          </div>
        </div>
        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-[var(--color-ink-muted)]">
          {blueprint.regionalSuitability.adjustmentsAndNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </Card>

      {/* 2. Complete Cultivation & Irrigation Schedule */}
      <Card>
        <CardHeader
          title="2. Complete Cultivation & Irrigation Schedule"
          description={`Method: ${blueprint.irrigationPlan.recommendedMethod} • Water Requirement: ${blueprint.irrigationPlan.waterRequirementMm} mm`}
          action={
            <StatusBadge tone="info">
              Critical Stages: {blueprint.irrigationPlan.criticalIrrigationStages.length}
            </StatusBadge>
          }
        />
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
              <p className="font-bold uppercase text-[var(--color-forest-900)]">
                Watering Schedule Plan
              </p>
              <p className="mt-1 text-sm font-medium text-[var(--color-ink)]">
                {blueprint.irrigationPlan.wateringSchedulePlan}
              </p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--color-leaf-100)] bg-[var(--color-leaf-50)] p-3 text-xs">
              <p className="font-bold uppercase text-[var(--color-forest-900)]">
                Critical Irrigation Stages
              </p>
              <p className="mt-1 text-sm font-bold text-[var(--color-forest-900)]">
                {blueprint.irrigationPlan.criticalIrrigationStages.join(' • ')}
              </p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
              <p className="font-bold uppercase text-[var(--color-ink)]">
                Disease Watering Safeguard
              </p>
              <p className="mt-1 text-sm font-medium text-[var(--color-ink)]">
                {blueprint.irrigationPlan.diseaseWateringAdjustment}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {blueprint.irrigationPlan.milestones.map((m, idx) => (
              <div
                key={idx}
                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[var(--color-ink)]">
                    {m.stageName}
                  </p>
                  <StatusBadge
                    tone={m.isCriticalIrrigationStage ? 'warning' : 'neutral'}
                  >
                    {m.targetDateRange ?? `DAS ${m.startDas}–${m.endDas}`}
                  </StatusBadge>
                </div>
                <p className="mt-1.5 font-medium text-[var(--color-forest-900)]">
                  <strong>Irrigation:</strong> {m.irrigationFocus}
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--color-ink-muted)]">
                  {m.agronomicTasks.map((t, tIdx) => (
                    <li key={tIdx}>{t}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* 3. Exact Fertilizer & NPK Schedule Scaled to Farm Acreage */}
      <Card>
        <CardHeader
          title={`3. Exact Fertilizer & NPK Schedule Scaled to ${displayArea} ${displayAreaUnit} (${blueprint.fertilizerPlan.areaInHectares} ha)`}
          description={`Dataset NPK Guidance: ${blueprint.fertilizerPlan.rawDatasetGuidance}`}
          action={
            <div className="flex flex-wrap gap-2">
              <StatusBadge tone="neutral">
                Rate: {blueprint.fertilizerPlan.perHectareTargetKg.n}:
                {blueprint.fertilizerPlan.perHectareTargetKg.p}:
                {blueprint.fertilizerPlan.perHectareTargetKg.k} kg/ha
              </StatusBadge>
              <StatusBadge tone="success">
                Farm Total: {blueprint.fertilizerPlan.totalForFarmAreaKg.n}N :{' '}
                {blueprint.fertilizerPlan.totalForFarmAreaKg.p}P :{' '}
                {blueprint.fertilizerPlan.totalForFarmAreaKg.k}K kg
              </StatusBadge>
            </div>
          }
        />
        <div className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {blueprint.fertilizerPlan.splitSchedule.map((split, idx) => (
              <div
                key={idx}
                className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 text-xs"
              >
                <p className="text-sm font-bold text-[var(--color-forest-900)]">
                  {split.stageLabel}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--color-ink-muted)]">
                  {split.timingGuidance}
                </p>
                <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
                  <p className="text-xs font-bold uppercase text-[var(--color-ink-subtle)]">
                    Exact Quantity for {displayArea} {displayAreaUnit}:
                  </p>
                  <p className="mt-1 text-base font-bold text-[var(--color-ink)]">
                    {split.forFarmAreaKg.n} kg N • {split.forFarmAreaKg.p} kg P •{' '}
                    {split.forFarmAreaKg.k} kg K
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--color-ink-subtle)]">
                    Per-Hectare Equivalent: {split.perHectareKg.n} :{' '}
                    {split.perHectareKg.p} : {split.perHectareKg.k} kg/ha
                  </p>
                  <p className="mt-1.5 border-t border-[var(--color-border)] pt-1.5 text-xs font-semibold text-[var(--color-forest-900)]">
                    Commercial Fertilizer Estimate: ~
                    {split.commercialBagEstimateForFarm.ureaKg} kg Urea • ~
                    {split.commercialBagEstimateForFarm.dapKg} kg DAP • ~
                    {split.commercialBagEstimateForFarm.mopKg} kg MOP
                  </p>
                </div>
                <p className="mt-2.5 leading-5 text-[var(--color-ink-muted)]">
                  {split.applicationInstructions}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--color-leaf-100)] bg-[var(--color-leaf-50)] p-3.5 text-xs">
            <p className="font-bold uppercase text-[var(--color-forest-900)]">
              Micronutrient, Potash &amp; Organic Guidance from Dataset
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[var(--color-ink)]">
              {blueprint.fertilizerPlan.micronutrientAndOrganicNotes.map(
                (note, idx) => (
                  <li key={idx}>{note}</li>
                ),
              )}
            </ul>
          </div>
        </div>
      </Card>

      {/* 4. Proactive Karnataka Disease & Weather Watchlist */}
      <Card>
        <CardHeader
          title="4. Proactive Karnataka Disease & Weather Watchlist"
          description="Key regional diseases from Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv with live weather trigger monitoring."
          action={
            <StatusBadge tone="warning">
              {blueprint.diseaseWatchlist.length} Dataset Watch Record(s)
            </StatusBadge>
          }
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {blueprint.diseaseWatchlist.map((d) => (
            <div
              key={d.recordId}
              className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-[var(--color-forest-800)]">
                    [{d.recordId}]
                  </span>{' '}
                  <span className="text-base font-bold text-[var(--color-ink)]">
                    {d.diseaseName}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge
                    tone={
                      d.liveWeatherMatchRisk === 'High Active Trigger'
                        ? 'error'
                        : 'warning'
                    }
                  >
                    {d.liveWeatherMatchRisk ?? 'Active Watch'}
                  </StatusBadge>
                  <StatusBadge tone="neutral">
                    Risk: {d.severityRiskLevel}
                  </StatusBadge>
                </div>
              </div>
              <p className="mt-1 text-[11px] text-[var(--color-ink-subtle)]">
                Pathogen: <strong>{d.pathogenType}</strong> (<em>{d.causalAgent}</em>) •
                Affected Parts: {d.affectedPlantParts}
              </p>
              <div className="mt-2.5 space-y-1.5 rounded-[var(--radius-md)] bg-[var(--color-surface)] p-3">
                <p>
                  <strong>Visual Symptoms:</strong> {d.visualSymptoms}
                </p>
                <p>
                  <strong>Trigger Weather Conditions:</strong>{' '}
                  <span className="font-semibold text-[var(--color-forest-900)]">
                    {d.triggerWeatherConditions}
                  </span>
                </p>
                <p>
                  <strong>Preventive Measures:</strong> {d.preventiveMeasures}
                </p>
                <p>
                  <strong>Organic / Bio Solution:</strong>{' '}
                  <span className="font-semibold text-[var(--color-forest-900)]">
                    {d.organicBioSolution}
                  </span>
                </p>
                <p>
                  <strong>Chemical Dosage (Safety-Gated):</strong>{' '}
                  {d.chemicalSolutionDosage}
                </p>
                <p>
                  <strong>Watering Adjustment:</strong>{' '}
                  {d.diseaseWateringAdjustment}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Live Microclimate & Gemini Crop Intelligence Summary */}
      <Card>
        <CardHeader
          title="Live Agronomic Context (Weather + Gemini Diagnosis)"
          description="Real-time field microclimate and latest leaf scouting status for this crop cycle."
          action={
            <div className="flex flex-wrap items-center gap-2">
              {weatherAdvisory && (
                <StatusBadge tone={isLiveWeather ? 'success' : 'warning'}>
                  {isLiveWeather ? 'Live Weather' : 'Offline Cached'}
                </StatusBadge>
              )}
              {latestAnalysis && (
                <StatusBadge
                  tone={
                    latestAnalysis.dataSource === 'live-gemini-vision'
                      ? 'success'
                      : 'info'
                  }
                >
                  {latestAnalysis.dataSource === 'live-gemini-vision'
                    ? 'Live Gemini Vision'
                    : 'Agronomy Engine'}
                </StatusBadge>
              )}
            </div>
          }
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 text-sm">
            <p className="text-xs font-bold uppercase text-[var(--color-ink-subtle)]">
              Field Microclimate ({weatherAdvisory?.locationLabel ?? profileDistrict})
            </p>
            <p className="mt-1 font-semibold text-[var(--color-ink)]">
              {weatherAdvisory?.headline ?? 'Checking live Open-Meteo weather...'}
            </p>
            {weatherAdvisory?.current && (
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                Leaf Wetness: {weatherAdvisory.current.leafWetnessRisk} • Dew
                Point: {weatherAdvisory.current.dewPointC}°C • ET₀:{' '}
                {weatherAdvisory.current.evapotranspirationMm} mm/day
              </p>
            )}
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-leaf-50)] p-3.5 text-sm">
            <p className="text-xs font-bold uppercase text-[var(--color-forest-900)]">
              Latest Gemini Leaf Diagnosis
            </p>
            {latestAnalysis ? (
              <>
                <p className="mt-1 font-bold text-[var(--color-forest-900)]">
                  {latestAnalysis.primaryDiagnosis ??
                    latestAnalysis.predictedObservation ??
                    'Healthy Canopy'}
                </p>
                <p className="mt-1 text-xs text-[var(--color-ink)]">
                  Severity: <strong>{latestAnalysis.severityLevel}</strong> •
                  Confidence:{' '}
                  {Math.round((latestAnalysis.confidenceScore ?? 0.85) * 100)}%
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                No scouting diagnosis recorded yet for this cycle.
              </p>
            )}
          </div>
        </div>
      </Card>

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
                {cycle.soilType ?? blueprint.regionalSuitability.recommendedSoilTypes}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-[var(--color-ink-subtle)]">
                Irrigation Method
              </dt>
              <dd className="mt-1 text-sm font-medium text-[var(--color-ink)]">
                {cycle.irrigationMethod ?? blueprint.irrigationPlan.recommendedMethod}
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

            {dasResult?.status === 'valid' ? (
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
                {dasResult?.message ?? 'Check sowing date'}
              </Alert>
            )}
          </div>
        </Card>
      </div>

      {/* Reviewed Reference Schedule */}
      <Card>
        <CardHeader
          title="Growth-Stage Observation Windows"
          description={schedule.sourceLabel}
          action={<StatusBadge tone="info">Agronomy Reference</StatusBadge>}
        />
        <div className="mt-4">
          <DataTable
            caption={`${cropMeta.label} growth stage schedule`}
            columns={STAGE_COLUMNS}
            rows={schedule.stages}
            getRowKey={(row) => row.id}
          />
        </div>
      </Card>
    </>
  );
}
