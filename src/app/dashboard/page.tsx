'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import {
  CropIllustration,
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

  const cropTitle = activeCycle
    ? activeCycle.crop.charAt(0).toUpperCase() + activeCycle.crop.slice(1)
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
          description="Set up your farmer profile, farm plot, and first crop cycle to receive hyper-local weather advisories, stage care tasks, and Gemini AI leaf checks."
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
          {/* Greeting + Crop Visual + Prominent Language Selector */}
          <section
            aria-labelledby="home-greeting"
            className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <CropIllustration
                  crop={activeCycle.crop}
                  className="h-16 w-16 shrink-0 sm:h-20 sm:w-20"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={isCheckDueToday ? 'warning' : 'success'}>
                      {isCheckDueToday ? 'Check Due' : 'On Track'}
                    </StatusBadge>
                    {weatherAdvisory && (
                      <StatusBadge tone={isLiveWeather ? 'success' : 'warning'}>
                        {isLiveWeather ? 'Live Weather' : 'Offline Cached'}
                      </StatusBadge>
                    )}
                    {latestVisit?.lastAnalysis && (
                      <StatusBadge
                        tone={
                          latestVisit.lastAnalysis.dataSource ===
                          'live-gemini-vision'
                            ? 'success'
                            : 'info'
                        }
                      >
                        {latestVisit.lastAnalysis.dataSource ===
                        'live-gemini-vision'
                          ? 'Live Gemini Vision'
                          : 'Agronomy Engine'}
                      </StatusBadge>
                    )}
                  </div>

                  <h1
                    id="home-greeting"
                    className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-ink)] sm:text-3xl"
                  >
                    {strings.greeting}, {state.profile.name}
                  </h1>
                  <p className="mt-1 text-base font-semibold text-[var(--color-forest-900)]">
                    {activeFarm?.name ?? 'My Farm'} • {cropTitle}
                    {activeCycle.variety ? ` (${activeCycle.variety})` : ''}
                  </p>
                  <p className="mt-1.5 text-base text-[var(--color-ink-muted)]">
                    {isCheckDueToday
                      ? strings.checkDueToday
                      : `${strings.checkUpToDate}${nextCheckDate ? ` Next check: ${nextCheckDate}.` : ''}`}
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

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3">
              <button
                type="button"
                aria-expanded={showMoreDetails}
                onClick={() => setShowMoreDetails((prev) => !prev)}
                className="inline-flex min-h-12 items-center text-sm font-semibold text-[var(--color-forest-700)] hover:underline"
              >
                {showMoreDetails ? strings.hideDetails : strings.moreDetails}
              </button>

              {state.cropCycles.length > 1 ? (
                <select
                  aria-label="Switch farm or crop"
                  value={activeCycle.id}
                  onChange={(e) => setSelectedCycleId(e.target.value)}
                  className="min-h-12 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-sm font-semibold text-[var(--color-ink)]"
                >
                  {state.cropCycles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.crop.charAt(0).toUpperCase() + c.crop.slice(1)} (
                      {c.sowingDate})
                    </option>
                  ))}
                </select>
              ) : (
                <Link
                  href="/more"
                  className="inline-flex min-h-12 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] px-3.5 text-sm font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)]"
                >
                  Switch Farm / Crop
                </Link>
              )}
            </div>

            {showMoreDetails && (
              <dl className="mt-3 grid gap-3 rounded-[var(--radius-md)] bg-[var(--color-surface-subtle)] p-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-semibold text-[var(--color-ink-subtle)]">
                    Planted Date
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--color-ink)]">
                    {activeCycle.sowingDate}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-[var(--color-ink-subtle)]">
                    Crop Age
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--color-ink)]">
                    {dasResult?.status === 'valid'
                      ? `${dasResult.das} days old`
                      : 'Check planted date'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-[var(--color-ink-subtle)]">
                    Farm Size
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--color-ink)]">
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
          </section>

          {/* 4 Large Main Action Cards */}
          <section aria-label="Main actions">
            <div className="grid gap-4 sm:grid-cols-2">
              <Link
                href="/scouting/capture"
                className="group flex min-h-36 flex-col justify-between rounded-[var(--radius-xl)] border-2 border-[var(--color-forest-900)] bg-[var(--color-forest-900)] p-6 text-white shadow-[var(--shadow-md)] transition-colors hover:bg-[var(--color-forest-800)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-[var(--radius-lg)] bg-white/15">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-8 w-8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
                      <circle cx="12" cy="13" r="3.5" />
                    </svg>
                  </span>
                  <StatusBadge tone="warning">Weekly</StatusBadge>
                </div>
                <div className="mt-4">
                  <h2 className="text-xl font-bold">{strings.checkMyCrop}</h2>
                  <p className="mt-1 text-sm text-emerald-100">
                    {strings.checkMyCropDesc}
                  </p>
                </div>
              </Link>

              <Link
                href="/maintenance-plan"
                className="group flex min-h-36 flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--color-leaf-50)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-8 w-8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <path d="M16 2v4M8 2v4M3 10h18" />
                      <path d="m9 16 2 2 4-4" />
                    </svg>
                  </span>
                  <StatusBadge tone="info">Care Tasks</StatusBadge>
                </div>
                <div className="mt-4">
                  <h2 className="text-xl font-bold text-[var(--color-ink)]">
                    {strings.myCropPlan}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                    {strings.myCropPlanDesc}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => void fetchLiveWeather()}
                className="group flex min-h-36 flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 text-left shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--color-leaf-50)]"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-[var(--radius-lg)] bg-[#EFF6FF] text-[#1E40AF]">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-8 w-8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="8" r="3" />
                      <path d="M17.5 19H9a6 6 0 1 1 5.71-7.8A4.5 4.5 0 1 1 17.5 19Z" />
                    </svg>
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
                      ? 'Refreshing...'
                      : weatherAdvisory
                        ? isLiveWeather
                          ? 'Live Weather'
                          : 'Offline Cached'
                        : 'Checking...'}
                  </StatusBadge>
                </div>
                <div className="mt-4">
                  <h2 className="text-xl font-bold text-[var(--color-ink)]">
                    {strings.weather}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                    {weatherAdvisory
                      ? `${weatherAdvisory.headline} — ${weatherAdvisory.advisoryText}`
                      : 'Fetching hyper-local weather & leaf wetness telemetry...'}
                  </p>
                </div>
              </button>

              <Link
                href="/crop-history"
                className="group flex min-h-36 flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--color-leaf-50)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-8 w-8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v5l3 2" />
                    </svg>
                  </span>
                  <StatusBadge tone="neutral">Past Checks</StatusBadge>
                </div>
                <div className="mt-4">
                  <h2 className="text-xl font-bold text-[var(--color-ink)]">
                    {strings.cropHistory}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                    {strings.cropHistoryDesc}
                  </p>
                </div>
              </Link>
            </div>
          </section>

          {/* Live Hyper-Local Microclimate & Agronomic Weather Panel */}
          <Card>
            <CardHeader
              title="Hyper-Local Microclimate & Agronomic Weather"
              description={
                weatherAdvisory
                  ? `${weatherAdvisory.locationLabel} • Provider: ${weatherAdvisory.providerName}`
                  : `Location: ${profileDistrict}, ${profileState}`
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
                    Use GPS Location
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => void fetchLiveWeather()}
                    disabled={weatherLoading}
                  >
                    {weatherLoading ? 'Updating...' : 'Refresh Weather'}
                  </Button>
                </div>
              }
            />

            {gpsStatus && (
              <p className="mt-2 text-xs font-medium text-[var(--color-forest-800)]">
                {gpsStatus}
              </p>
            )}

            {weatherAdvisory?.current ? (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
                    <p className="text-xs font-semibold uppercase text-[var(--color-ink-subtle)]">
                      Temperature
                    </p>
                    <p className="mt-1 text-xl font-bold text-[var(--color-ink)]">
                      {weatherAdvisory.current.temperatureC}°C
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      Min {weatherAdvisory.current.tempMinC}°C / Max{' '}
                      {weatherAdvisory.current.tempMaxC}°C
                    </p>
                  </div>

                  <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
                    <p className="text-xs font-semibold uppercase text-[var(--color-ink-subtle)]">
                      Humidity &amp; Dew Point
                    </p>
                    <p className="mt-1 text-xl font-bold text-[var(--color-ink)]">
                      {weatherAdvisory.current.relativeHumidityPct}% RH
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      Dew Point: {weatherAdvisory.current.dewPointC}°C
                    </p>
                  </div>

                  <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
                    <p className="text-xs font-semibold uppercase text-[var(--color-ink-subtle)]">
                      Leaf Wetness &amp; Wind
                    </p>
                    <p className="mt-1 text-base font-bold uppercase text-[var(--color-ink)]">
                      {weatherAdvisory.current.leafWetnessRisk} Wetness
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      Wind: {weatherAdvisory.current.windSpeedKmh} km/h
                    </p>
                  </div>

                  <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
                    <p className="text-xs font-semibold uppercase text-[var(--color-ink-subtle)]">
                      Rain, Soil &amp; ET₀
                    </p>
                    <p className="mt-1 text-base font-bold text-[var(--color-ink)]">
                      {weatherAdvisory.current.precipitationMm} mm (
                      {weatherAdvisory.current.precipitationProbabilityPct}%)
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      Soil: {weatherAdvisory.current.soilMoisturePct}% • ET₀:{' '}
                      {weatherAdvisory.current.evapotranspirationMm} mm/d
                    </p>
                  </div>
                </div>

                {/* Dynamic Agronomic Weather Advisories */}
                {weatherAdvisory.agronomicAlerts &&
                  weatherAdvisory.agronomicAlerts.length > 0 && (
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-subtle)]">
                        Field-Specific Agronomic Weather Advisories
                      </p>
                      {weatherAdvisory.agronomicAlerts.map((alertItem) => (
                        <div
                          key={alertItem.id}
                          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-leaf-50)] p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-bold text-[var(--color-forest-900)]">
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
                          <p className="mt-1 text-sm text-[var(--color-ink)]">
                            {alertItem.recommendation}
                          </p>
                          {alertItem.recommendationKn && (
                            <p
                              lang="kn"
                              className="mt-1 text-xs font-medium text-[var(--color-forest-800)]"
                            >
                              ಕನ್ನಡ ಸಲಹೆ: {alertItem.recommendationKn}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                {/* 7-Day Forecast Strip */}
                {weatherAdvisory.forecast7Day &&
                  weatherAdvisory.forecast7Day.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--color-ink-subtle)]">
                        7-Day Agricultural Forecast
                      </p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                        {weatherAdvisory.forecast7Day.map((day) => (
                          <div
                            key={day.date}
                            className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-xs"
                          >
                            <p className="font-bold text-[var(--color-ink)]">
                              {day.date.slice(5)}
                            </p>
                            <p className="mt-1 font-semibold text-[var(--color-forest-900)]">
                              {day.tempMinC}°–{day.tempMaxC}°C
                            </p>
                            <p className="text-[var(--color-ink-muted)]">
                              Rain: {day.precipitationProbPct}% (
                              {day.precipitationSumMm}mm)
                            </p>
                            <p className="text-[var(--color-ink-subtle)]">
                              Wind: {day.windSpeedMaxKmh} km/h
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

          {/* Today's Tasks */}
          <Card>
            <CardHeader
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
                  title="No reviewed task is available for this crop stage"
                >
                  You can still check your plants with{' '}
                  <strong>{strings.checkMyCrop}</strong> or ask an expert in{' '}
                  <Link href="/maintenance-plan" className="underline">
                    {strings.myCropPlan}
                  </Link>
                  .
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
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <TaskCategoryIcon title={task.title} />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-base font-bold ${
                              isDone
                                ? 'line-through text-[var(--color-ink-subtle)]'
                                : 'text-[var(--color-ink)]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="mt-0.5 text-sm text-[var(--color-ink-muted)]">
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
                          {isDone ? strings.done : strings.markDone}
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
