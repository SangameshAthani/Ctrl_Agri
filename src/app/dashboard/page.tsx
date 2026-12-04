'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import {
  AGRI_IMAGES,
  AgriFeatureIcon,
  CircularProgressRing,
  CropPhotoThumb,
  TaskCategoryIcon,
} from '@/components/ui/CropVisuals';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { ListenButton } from '@/components/ui/ListenButton';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  addDaysIsoDate,
  calculateDaysAfterSowing,
  getTodayIsoDate,
} from '@/lib/agronomy/das';
import { lookupMaintenanceSchedule } from '@/lib/agronomy/maintenanceSchedule';
import { upsertTaskReminder } from '@/lib/agronomy/reminders';
import { getNextScheduledScoutingDate } from '@/lib/agronomy/schedules';
import { formatAreaWithNormalized } from '@/lib/agronomy/units';
import { getFarmerStrings } from '@/lib/i18n/messages';
import { saveDemoState } from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';
import type { WeatherAdvisoryResponse } from '@/lib/weather/weatherService';
import { CROP_CATALOG } from '@/types/crop';

const VISUAL_GROWTH_STAGES = [
  { id: 'seedling', label: 'Seedling', icon: '🌱' },
  { id: 'vegetative', label: 'Vegetative', icon: '🌿' },
  { id: 'flowering', label: 'Flowering', icon: '🌼' },
  { id: 'fruiting', label: 'Fruiting', icon: '🍅' },
  { id: 'harvest', label: 'Harvest', icon: '🧺' },
] as const;

export default function DashboardPage() {
  const snapshot = useDemoWorkspace();
  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [weatherAdvisory, setWeatherAdvisory] =
    useState<WeatherAdvisoryResponse | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const state = snapshot.ok ? snapshot.data : null;
  const preferredLang = state?.profile?.preferredLanguage;
  const strings = getFarmerStrings(preferredLang);

  const activeCycle =
    state?.cropCycles.find((c) => c.id === selectedCycleId) ??
    state?.cropCycles[0] ??
    null;
  const activeFarm = activeCycle
    ? state?.farms.find((f) => f.id === activeCycle.farmId) ?? state?.farms[0]
    : state?.farms[0];

  const todayIso = snapshot.hydrated ? getTodayIsoDate() : '';
  const dasResult =
    activeCycle && todayIso
      ? calculateDaysAfterSowing(activeCycle.sowingDate, todayIso)
      : null;

  const latestVisit = activeCycle
    ? [...(state?.scoutingVisits ?? [])]
        .filter((v) => v.cycleId === activeCycle.id)
        .sort((a, b) => b.visitDate.localeCompare(a.visitDate))[0] ?? null
    : null;

  const nextCheckDate =
    activeCycle && todayIso
      ? getNextScheduledScoutingDate(
          activeCycle.sowingDate,
          latestVisit?.visitDate,
          todayIso,
        )
      : null;

  const isCheckDueToday = Boolean(
    nextCheckDate && todayIso && nextCheckDate <= todayIso,
  );

  const scheduleLookup =
    activeCycle && dasResult?.status === 'valid'
      ? lookupMaintenanceSchedule(activeCycle.crop, dasResult.das)
      : null;

  const todaysTasks =
    scheduleLookup?.status === 'available'
      ? scheduleLookup.currentStage.tasks.slice(0, 3)
      : [];

  const profileDistrict = state?.profile?.district?.trim() || 'Field Station';
  const profileState = state?.profile?.state?.trim() || 'India';
  const profileLat = state?.profile?.coordinates?.latitude;
  const profileLon = state?.profile?.coordinates?.longitude;
  const activeCropName = activeCycle?.crop ?? 'tomato';
  const activeDas = dasResult?.status === 'valid' ? dasResult.das : undefined;
  const hasProfile = Boolean(state?.profile);

  const cropMeta = activeCycle
    ? CROP_CATALOG.find((c) => c.id === activeCycle.crop) ?? null
    : null;
  const totalDurationDays = Number(
    cropMeta?.typicalCycleDays.match(/\d+/g)?.pop() ?? 120
  );
  const currentDas = dasResult?.status === 'valid' ? dasResult.das : 0;
  const stageProgressPct = Math.min(
    100,
    Math.max(5, Math.round((currentDas / Math.max(1, totalDurationDays)) * 100))
  );
  const currentStageIndex = Math.min(
    4,
    Math.floor((stageProgressPct / 100) * VISUAL_GROWTH_STAGES.length)
  );

  async function fetchLiveWeather(overrideCoords?: {
    latitude: number;
    longitude: number;
  }) {
    if (weatherLoading) return;
    setWeatherLoading(true);
    try {
      const res = await fetch('/api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          district: profileDistrict,
          state: profileState,
          latitude: overrideCoords?.latitude ?? profileLat,
          longitude: overrideCoords?.longitude ?? profileLon,
          crop: activeCropName,
          das: activeDas,
        }),
      });
      const data = (await res.json()) as WeatherAdvisoryResponse;
      setWeatherAdvisory(data);
    } catch {
      setWeatherAdvisory({
        status: 'unavailable',
        providerName: 'Offline Weather Cache',
        updatedAt: null,
        locationLabel: profileDistrict,
        headline: 'Weather not available right now',
        advisoryText:
          'Check local sky and wind conditions before working in the field.',
      });
    } finally {
      setWeatherLoading(false);
    }
  }

  useEffect(() => {
    if (!snapshot.hydrated || !hasProfile) return;
    let cancelled = false;
    fetch('/api/weather', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        district: profileDistrict,
        state: profileState,
        latitude: profileLat,
        longitude: profileLon,
        crop: activeCropName,
        das: activeDas,
      }),
    })
      .then((res) => res.json() as Promise<WeatherAdvisoryResponse>)
      .then((data) => {
        if (!cancelled) setWeatherAdvisory(data);
      })
      .catch(() => {
        if (!cancelled) {
          setWeatherAdvisory({
            status: 'unavailable',
            providerName: 'Offline Weather Cache',
            updatedAt: null,
            locationLabel: profileDistrict,
            headline: 'Weather not available right now',
            advisoryText:
              'Check local sky and wind conditions before working in the field.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    snapshot.hydrated,
    hasProfile,
    profileDistrict,
    profileState,
    profileLat,
    profileLon,
    activeCropName,
    activeDas,
  ]);

  function handleUseGpsLocation() {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('Browser GPS is not available on this device.');
      return;
    }
    setGpsStatus('Detecting farm GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
          capturedAt: new Date().toISOString(),
        };
        setGpsStatus(
          `GPS locked (${coords.latitude.toFixed(3)}°N, ${coords.longitude.toFixed(3)}°E)`,
        );
        if (state && state.profile) {
          saveDemoState({
            ...state,
            profile: {
              ...state.profile,
              coordinates: coords,
            },
          });
          notifyDemoStoreChanged();
        }
        void fetchLiveWeather(coords);
      },
      () => {
        setGpsStatus(
          `GPS permission declined — using ${profileDistrict}, ${profileState} geocoding.`,
        );
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  }

  function handleToggleTaskDone(
    taskId: string,
    defaultReminderDate: string,
    currentlyDone: boolean,
  ) {
    if (!state || !todayIso) return;
    setActionError(null);
    const nextReminders = upsertTaskReminder(state.taskReminders, {
      taskId,
      defaultReminderDate,
      action: currentlyDone ? 'reopen' : 'complete',
      todayIso,
    });
    const res = saveDemoState({
      ...state,
      taskReminders: nextReminders,
    });
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    notifyDemoStoreChanged();
  }

  function handleWeatherCardClick() {
    void fetchLiveWeather();
    if (typeof document !== 'undefined') {
      document
        .getElementById('live-weather-section')
        ?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  const cropTitle = activeCycle
    ? cropMeta?.label ??
      activeCycle.crop.charAt(0).toUpperCase() + activeCycle.crop.slice(1)
    : '';

  const isLiveWeather = weatherAdvisory?.status === 'live';

  return (
    <AppShell workspace="farmer">
      {actionError && <ErrorState description={actionError} />}

      {!snapshot.hydrated ? (
        <LoadingState label="Loading your farm home..." />
      ) : !state?.profile || !activeCycle ? (
        <EmptyState
          title="Welcome to Ctrl_Agri"
          description="Set up your farmer profile, farm plot, and first crop cycle to receive visual weather cards, daily crop care steps, and plant photo checks."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/create-account">
                <Button variant="primary" size="lg">
                  Set Up My Farm &amp; Crop Cycle
                </Button>
              </Link>
              <Link href="/sign-in">
                <Button variant="outline" size="lg">
                  Sign In to Existing Account
                </Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* 1. Welcome Banner with Farmer Avatar, Compact Weather & Audio Controls */}
          <section
            aria-labelledby="home-greeting"
            className="relative overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[var(--color-leaf-500)] bg-[var(--color-leaf-50)] shadow-xs sm:h-20 sm:w-20">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={AGRI_IMAGES.farmerAvatarPortrait}
                    alt={`${state.profile.name} farmer profile portrait`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={isCheckDueToday ? 'warning' : 'success'}>
                      {isCheckDueToday ? 'Check Due Today' : 'Healthy & On Track'}
                    </StatusBadge>
                    {weatherAdvisory?.current && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-extrabold text-[#1E40AF]">
                        <AgriFeatureIcon name="weather" className="h-4 w-4" />
                        <span>
                          {weatherAdvisory.current.temperatureC}°C •{' '}
                          {profileDistrict}
                        </span>
                      </span>
                    )}
                  </div>

                  <h1
                    id="home-greeting"
                    className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--color-ink)] sm:text-3xl"
                  >
                    {strings.greeting}, {state.profile.name}
                  </h1>
                  <p className="mt-0.5 text-sm font-bold text-[var(--color-forest-900)] sm:text-base">
                    {activeFarm?.name ?? 'My Farm'} • {cropTitle}
                    {activeCycle.variety ? ` (${activeCycle.variety})` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <LanguageSelector />
                <ListenButton
                  label={strings.listen}
                  stopLabel={strings.stop}
                  lang={preferredLang}
                  text={`${strings.greeting}, ${state.profile.name}. ${activeFarm?.name ?? 'My Farm'}, ${cropTitle}. ${isCheckDueToday ? strings.checkDueToday : strings.checkUpToDate}`}
                />
              </div>
            </div>
          </section>

          {/* 2. 6 Large Visual Main Action Cards (Section 5: Icon-First, Image-Rich) */}
          <section aria-label="Main actions" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold uppercase tracking-wide text-[var(--color-ink-muted)]">
                Quick Visual Actions — Tap to Start
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
              {/* Card 1: Scan My Plant */}
              <Link
                href="/scouting/capture"
                className="group relative flex min-h-36 flex-col justify-between overflow-hidden rounded-[var(--radius-xl)] border-2 border-[var(--color-forest-900)] bg-[var(--color-forest-900)] p-4 text-white shadow-[var(--shadow-md)] transition-all hover:-translate-y-0.5 hover:bg-[var(--color-forest-800)] sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-13 w-13 items-center justify-center rounded-[var(--radius-lg)] bg-[#FBC02D] text-[#263238] shadow-xs transition-transform group-hover:scale-105">
                    <AgriFeatureIcon name="scan-plant" className="h-7 w-7" />
                  </span>
                  <span className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-extrabold text-white">
                    Camera AI
                  </span>
                </div>
                <div className="mt-3">
                  <h3 className="text-lg font-extrabold leading-snug text-white sm:text-xl">
                    Scan My Plant
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-emerald-100 sm:text-sm">
                    Identify &amp; check leaf health
                  </p>
                </div>
              </Link>

              {/* Card 2: My Crops */}
              <Link
                href="/crop-cycles"
                className="group flex min-h-36 flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] transition-all hover:-translate-y-0.5 hover:border-[var(--color-forest-900)] hover:bg-[var(--color-leaf-50)] sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-13 w-13 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)] transition-transform group-hover:scale-105">
                    <AgriFeatureIcon name="my-crops" className="h-7 w-7" />
                  </span>
                  <StatusBadge tone="success">
                    {state.cropCycles.length} Active
                  </StatusBadge>
                </div>
                <div className="mt-3">
                  <h3 className="text-lg font-extrabold leading-snug text-[var(--color-ink)] sm:text-xl">
                    My Crops
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)] sm:text-sm">
                    Manage planted crops
                  </p>
                </div>
              </Link>

              {/* Card 3: Field Visit (6-Sample Testing) */}
              <Link
                href="/scouting"
                className="group flex min-h-36 flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] transition-all hover:-translate-y-0.5 hover:border-[var(--color-forest-900)] hover:bg-[var(--color-leaf-50)] sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-13 w-13 items-center justify-center rounded-[var(--radius-lg)] bg-[#FEF3C7] text-[#B45309] transition-transform group-hover:scale-105">
                    <AgriFeatureIcon name="field-visit" className="h-7 w-7" />
                  </span>
                  <StatusBadge tone="warning">6 Samples</StatusBadge>
                </div>
                <div className="mt-3">
                  <h3 className="text-lg font-extrabold leading-snug text-[var(--color-ink)] sm:text-xl">
                    Field Visit
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)] sm:text-sm">
                    6-sample field test &amp; checks
                  </p>
                </div>
              </Link>

              {/* Card 4: Weather */}
              <button
                type="button"
                onClick={handleWeatherCardClick}
                className="group flex min-h-36 flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 text-left shadow-[var(--shadow-sm)] transition-all hover:-translate-y-0.5 hover:border-[#1E40AF] hover:bg-[#EFF6FF]/60 sm:p-5"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex h-13 w-13 items-center justify-center rounded-[var(--radius-lg)] bg-[#EFF6FF] text-[#1E40AF] transition-transform group-hover:scale-105">
                    <AgriFeatureIcon name="weather" className="h-7 w-7" />
                  </span>
                  <StatusBadge
                    tone={
                      weatherLoading
                        ? 'neutral'
                        : isLiveWeather
                          ? 'success'
                          : 'warning'
                    }
                  >
                    {weatherLoading
                      ? 'Updating...'
                      : weatherAdvisory?.current
                        ? `${weatherAdvisory.current.temperatureC}°C`
                        : 'Live'}
                  </StatusBadge>
                </div>
                <div className="mt-3">
                  <h3 className="text-lg font-extrabold leading-snug text-[var(--color-ink)] sm:text-xl">
                    {strings.weather}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)] sm:text-sm">
                    Rain, wind &amp; spray window
                  </p>
                </div>
              </button>

              {/* Card 5: Crop Health & Care Plan */}
              <Link
                href="/maintenance-plan"
                className="group flex min-h-36 flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] transition-all hover:-translate-y-0.5 hover:border-[var(--color-forest-900)] hover:bg-[var(--color-leaf-50)] sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-13 w-13 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)] transition-transform group-hover:scale-105">
                    <AgriFeatureIcon name="crop-health" className="h-7 w-7" />
                  </span>
                  <StatusBadge tone="info">Care Plan</StatusBadge>
                </div>
                <div className="mt-3">
                  <h3 className="text-lg font-extrabold leading-snug text-[var(--color-ink)] sm:text-xl">
                    Crop Health
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)] sm:text-sm">
                    Watering, NPK &amp; care tasks
                  </p>
                </div>
              </Link>

              {/* Card 6: Crop History */}
              <Link
                href="/crop-history"
                className="group flex min-h-36 flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] transition-all hover:-translate-y-0.5 hover:border-[var(--color-forest-900)] hover:bg-[var(--color-leaf-50)] sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-13 w-13 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)] transition-transform group-hover:scale-105">
                    <AgriFeatureIcon name="crop-history" className="h-7 w-7" />
                  </span>
                  <StatusBadge tone="neutral">
                    {state.scoutingVisits.length} Scans
                  </StatusBadge>
                </div>
                <div className="mt-3">
                  <h3 className="text-lg font-extrabold leading-snug text-[var(--color-ink)] sm:text-xl">
                    {strings.cropHistory}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)] sm:text-sm">
                    Past scans &amp; progress
                  </p>
                </div>
              </Link>
            </div>
          </section>

          {/* 3. Visual Crop Overview & Growth Stage Progress Card (Section 5 & Section 8) */}
          <Card>
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-4">
                <CropPhotoThumb
                  crop={activeCycle.crop}
                  className="h-20 w-20 rounded-[var(--radius-lg)] sm:h-24 sm:w-24"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone="success">
                      {scheduleLookup?.status === 'available'
                        ? scheduleLookup.currentStage.stageLabel
                        : VISUAL_GROWTH_STAGES[currentStageIndex].label}
                    </StatusBadge>
                    <StatusBadge tone={isCheckDueToday ? 'warning' : 'info'}>
                      {isCheckDueToday ? 'Leaf Check Due' : 'Healthy Growth'}
                    </StatusBadge>
                  </div>
                  <h2 className="text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">
                    {cropTitle}
                  </h2>
                  <p className="text-xs font-semibold text-[var(--color-ink-muted)] sm:text-sm">
                    Planted {activeCycle.sowingDate} •{' '}
                    {activeFarm
                      ? formatAreaWithNormalized(
                          activeFarm.area,
                          activeFarm.areaUnit,
                        )
                      : 'Farm Plot'}
                  </p>
                </div>
              </div>

              {/* Circular DAS & Growth Progress Ring + Cycle Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-4 md:justify-end">
                <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3.5 py-2.5">
                  <CircularProgressRing
                    value={currentDas}
                    max={totalDurationDays}
                    size={64}
                    label={`Day ${currentDas}`}
                    sublabel={`of ${totalDurationDays}d`}
                    tone="green"
                  />
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-ink-muted)]">
                      Crop Age (DAS)
                    </p>
                    <p className="text-sm font-extrabold text-[var(--color-forest-900)]">
                      {stageProgressPct}% Stage Progress
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      Next check: {nextCheckDate ?? 'Today'}
                    </p>
                  </div>
                </div>

                {state.cropCycles.length > 1 ? (
                  <select
                    aria-label="Switch farm or crop"
                    value={activeCycle.id}
                    onChange={(e) => setSelectedCycleId(e.target.value)}
                    className="min-h-12 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-sm font-bold text-[var(--color-ink)]"
                  >
                    {state.cropCycles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.crop.charAt(0).toUpperCase() + c.crop.slice(1)} (
                        {c.sowingDate})
                      </option>
                    ))}
                  </select>
                ) : (
                  <Link href="/crop-cycles/new">
                    <Button variant="outline">+ Add Crop</Button>
                  </Link>
                )}
              </div>
            </div>

            {/* Visual 5-Stage Crop Lifecycle Stepper */}
            <div className="mt-5 space-y-2 border-t border-[var(--color-border)] pt-4">
              <div className="flex items-center justify-between text-xs font-bold text-[var(--color-ink-muted)]">
                <span>Visual Growth Timeline</span>
                <button
                  type="button"
                  aria-expanded={showMoreDetails}
                  onClick={() => setShowMoreDetails((prev) => !prev)}
                  className="font-extrabold text-[var(--color-forest-800)] hover:underline"
                >
                  {showMoreDetails ? strings.hideDetails : strings.moreDetails}
                </button>
              </div>

              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {VISUAL_GROWTH_STAGES.map((stage, idx) => {
                  const isCompleted = idx < currentStageIndex;
                  const isCurrent = idx === currentStageIndex;
                  return (
                    <div
                      key={stage.id}
                      className={`flex flex-col items-center rounded-[var(--radius-md)] border px-2 py-2 text-center transition-all ${
                        isCurrent
                          ? 'border-[var(--color-forest-900)] bg-[var(--color-leaf-50)] font-extrabold text-[var(--color-forest-900)] shadow-2xs'
                          : isCompleted
                            ? 'border-[var(--color-leaf-500)]/40 bg-[var(--color-surface-subtle)] font-bold text-[var(--color-forest-800)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink-muted)]'
                      }`}
                    >
                      <span className="text-lg" aria-hidden="true">
                        {stage.icon}
                      </span>
                      <span className="mt-1 truncate max-w-full text-[11px] sm:text-xs">
                        {stage.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {showMoreDetails && (
              <dl className="mt-3 grid gap-3 rounded-[var(--radius-md)] bg-[var(--color-surface-subtle)] p-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-bold text-[var(--color-ink-subtle)]">
                    Planted Date
                  </dt>
                  <dd className="mt-0.5 font-extrabold text-[var(--color-ink)]">
                    {activeCycle.sowingDate}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold text-[var(--color-ink-subtle)]">
                    Crop Age
                  </dt>
                  <dd className="mt-0.5 font-extrabold text-[var(--color-ink)]">
                    {dasResult?.status === 'valid'
                      ? `${dasResult.das} days old`
                      : 'Check planted date'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold text-[var(--color-ink-subtle)]">
                    Farm Size
                  </dt>
                  <dd className="mt-0.5 font-extrabold text-[var(--color-ink)]">
                    {activeFarm
                      ? formatAreaWithNormalized(
                          activeFarm.area,
                          activeFarm.areaUnit,
                        )
                      : 'Not set'}
                  </dd>
                </div>
              </dl>
            )}
          </Card>

          {/* 4. Visual Weather & Farm Condition Cards (Section 9) */}
          <div id="live-weather-section">
            <Card>
              <CardHeader
                icon={<AgriFeatureIcon name="weather" className="h-6 w-6" />}
                title="Live Farm Weather & Crop Conditions"
                description={
                  weatherAdvisory
                    ? `${weatherAdvisory.locationLabel} • ${weatherAdvisory.providerName}`
                    : `${profileDistrict}, ${profileState}`
                }
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    {weatherAdvisory && (
                      <StatusBadge tone={isLiveWeather ? 'success' : 'warning'}>
                        {isLiveWeather ? 'Live Weather' : 'Offline Cached'}
                      </StatusBadge>
                    )}
                    <Button
                      variant="outline"
                      onClick={handleUseGpsLocation}
                      disabled={weatherLoading}
                    >
                      📍 GPS Location
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => void fetchLiveWeather()}
                      disabled={weatherLoading}
                    >
                      {weatherLoading ? 'Updating...' : 'Refresh'}
                    </Button>
                  </div>
                }
              />

              {gpsStatus && (
                <p className="mt-2 text-xs font-bold text-[var(--color-forest-800)]">
                  {gpsStatus}
                </p>
              )}

              {weatherAdvisory?.current ? (
                <div className="mt-4 space-y-4">
                  {/* 4 Visual Weather Cards with Large Icons */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {/* Temperature */}
                    <div className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[#FEF3C7] text-[#B45309]">
                        <AgriFeatureIcon name="temperature" className="h-6 w-6" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--color-ink-muted)]">
                          Temperature
                        </p>
                        <p className="mt-0.5 text-xl font-extrabold text-[var(--color-ink)]">
                          {weatherAdvisory.current.temperatureC}°C
                        </p>
                        <p className="text-[11px] font-medium text-[var(--color-ink-muted)]">
                          {weatherAdvisory.current.tempMinC}° –{' '}
                          {weatherAdvisory.current.tempMaxC}°C
                        </p>
                      </div>
                    </div>

                    {/* Rain Probability */}
                    <div className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[#EFF6FF] text-[#1E40AF]">
                        <AgriFeatureIcon name="rain" className="h-6 w-6" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--color-ink-muted)]">
                          Rain Chance
                        </p>
                        <p className="mt-0.5 text-xl font-extrabold text-[var(--color-ink)]">
                          {weatherAdvisory.current.precipitationProbabilityPct}%
                        </p>
                        <p className="text-[11px] font-medium text-[var(--color-ink-muted)]">
                          {weatherAdvisory.current.precipitationMm} mm • Soil{' '}
                          {weatherAdvisory.current.soilMoisturePct}%
                        </p>
                      </div>
                    </div>

                    {/* Humidity */}
                    <div className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[#E0F2FE] text-[#0369A1]">
                        <AgriFeatureIcon name="humidity" className="h-6 w-6" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--color-ink-muted)]">
                          Humidity
                        </p>
                        <p className="mt-0.5 text-xl font-extrabold text-[var(--color-ink)]">
                          {weatherAdvisory.current.relativeHumidityPct}%
                        </p>
                        <p className="text-[11px] font-medium text-[var(--color-ink-muted)]">
                          Dew: {weatherAdvisory.current.dewPointC}°C
                        </p>
                      </div>
                    </div>

                    {/* Wind & Crop Wetness Condition */}
                    <div className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]">
                        <AgriFeatureIcon name="wind" className="h-6 w-6" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--color-ink-muted)]">
                          Wind &amp; Leaf
                        </p>
                        <p className="mt-0.5 text-lg font-extrabold capitalize text-[var(--color-ink)]">
                          {weatherAdvisory.current.windSpeedKmh} km/h
                        </p>
                        <p className="text-[11px] font-semibold capitalize text-[var(--color-forest-900)]">
                          {weatherAdvisory.current.leafWetnessRisk} wetness
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Dynamic Agronomic Weather Advisories */}
                  {weatherAdvisory.agronomicAlerts &&
                    weatherAdvisory.agronomicAlerts.length > 0 && (
                      <div className="space-y-2.5">
                        {weatherAdvisory.agronomicAlerts.map((alertItem) => (
                          <div
                            key={alertItem.id}
                            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-leaf-50)] p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-extrabold text-[var(--color-forest-900)]">
                                {alertItem.title}
                              </p>
                              <div className="flex items-center gap-2">
                                <StatusBadge
                                  tone={
                                    alertItem.severity === 'critical'
                                      ? 'error'
                                      : alertItem.severity === 'warning'
                                        ? 'warning'
                                        : 'info'
                                  }
                                >
                                  {alertItem.category}
                                </StatusBadge>
                                <ListenButton
                                  label={strings.listen}
                                  stopLabel={strings.stop}
                                  lang={preferredLang}
                                  text={
                                    preferredLang === 'kn' &&
                                    alertItem.recommendationKn
                                      ? alertItem.recommendationKn
                                      : `${alertItem.title}. ${alertItem.recommendation}`
                                  }
                                />
                              </div>
                            </div>
                            <p className="mt-1 text-sm font-medium text-[var(--color-ink)]">
                              {alertItem.recommendation}
                            </p>
                            {alertItem.recommendationKn && (
                              <p
                                lang="kn"
                                className="mt-1 text-xs font-bold text-[var(--color-forest-800)]"
                              >
                                ಕನ್ನಡ ಸಲಹೆ: {alertItem.recommendationKn}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                  {/* Visual 7-Day Forecast Strip */}
                  {weatherAdvisory.forecast7Day &&
                    weatherAdvisory.forecast7Day.length > 0 && (
                      <div>
                        <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--color-ink-subtle)]">
                          7-Day Farm Forecast
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                          {weatherAdvisory.forecast7Day.map((day) => (
                            <div
                              key={day.date}
                              className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-extrabold text-[var(--color-ink)]">
                                  {day.date.slice(5)}
                                </span>
                                <span aria-hidden="true">
                                  {day.precipitationProbPct >= 50 ? '🌧️' : '☀️'}
                                </span>
                              </div>
                              <p className="mt-1.5 text-sm font-extrabold text-[var(--color-forest-900)]">
                                {day.tempMinC}°–{day.tempMaxC}°C
                              </p>
                              <p className="text-[11px] font-semibold text-[var(--color-ink-muted)]">
                                Rain: {day.precipitationProbPct}%
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              ) : (
                <div className="mt-4">
                  <Alert
                    tone="info"
                    title={weatherAdvisory?.headline ?? 'Checking weather...'}
                  >
                    {weatherAdvisory?.advisoryText ??
                      'Connecting to Open-Meteo agricultural weather service...'}
                  </Alert>
                </div>
              )}
            </Card>
          </div>

          {/* 5. Visual Today's Care Tasks */}
          <Card>
            <CardHeader
              icon={<AgriFeatureIcon name="crop-health" className="h-6 w-6" />}
              title={strings.todaysTasks}
              description={strings.todaysTasksDesc}
              action={
                <Link href="/maintenance-plan">
                  <Button variant="outline">{strings.seeAllTasks}</Button>
                </Link>
              }
            />
            {todaysTasks.length === 0 ? (
              <div className="mt-4">
                <Alert
                  tone="info"
                  title="No task scheduled for today"
                >
                  Tap{' '}
                  <Link href="/scouting/capture" className="font-bold underline">
                    Scan My Plant
                  </Link>{' '}
                  or open{' '}
                  <Link href="/maintenance-plan" className="font-bold underline">
                    {strings.myCropPlan}
                  </Link>{' '}
                  to see all growth stages.
                </Alert>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {todaysTasks.map((task) => {
                  const defaultDate =
                    addDaysIsoDate(
                      activeCycle.sowingDate,
                      task.reminderOffsetDays,
                    ) ?? todayIso;
                  const saved = state.taskReminders.find(
                    (r) => r.taskId === task.id,
                  );
                  const isDone = saved?.completed ?? false;
                  return (
                    <li
                      key={task.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border p-4 transition-colors ${
                        isDone
                          ? 'border-[var(--color-leaf-500)]/40 bg-[var(--color-leaf-50)]/40'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-subtle)]'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3.5">
                        <TaskCategoryIcon title={task.title} />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-base font-extrabold ${
                              isDone
                                ? 'line-through text-[var(--color-ink-subtle)]'
                                : 'text-[var(--color-ink)]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="mt-0.5 text-sm font-medium text-[var(--color-ink-muted)]">
                            {task.simpleExplanation}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <ListenButton
                          label={strings.listen}
                          stopLabel={strings.stop}
                          lang={preferredLang}
                          text={`${task.title}. ${task.simpleExplanation}`}
                        />
                        <Button
                          variant={isDone ? 'outline' : 'primary'}
                          onClick={() =>
                            handleToggleTaskDone(task.id, defaultDate, isDone)
                          }
                        >
                          {isDone ? `✓ ${strings.done}` : strings.markDone}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
