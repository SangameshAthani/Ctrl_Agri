'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import {
  AgriFeatureIcon,
  TaskCategoryIcon,
} from '@/components/ui/CropVisuals';
import { ListenButton } from '@/components/ui/ListenButton';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  addDaysIsoDate,
  calculateDaysAfterSowing,
  getTodayIsoDate,
} from '@/lib/agronomy/das';
import { buildCropCultivationBlueprint } from '@/lib/agronomy-dataset';
import { lookupMaintenanceSchedule } from '@/lib/agronomy/maintenanceSchedule';
import { getNextScheduledScoutingDate } from '@/lib/agronomy/schedules';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';
import type { WeatherAdvisoryResponse } from '@/lib/weather/weatherService';

export default function NotificationsPage() {
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;
  const [weatherAdvisory, setWeatherAdvisory] =
    useState<WeatherAdvisoryResponse | null>(null);
  const [checkingWeather, setCheckingWeather] = useState(false);

  const activeCycle = state?.cropCycles[0] ?? null;
  const activeFarm = activeCycle
    ? state?.farms.find((f) => f.id === activeCycle.farmId) ?? null
    : null;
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
  const latestAnalysis = latestVisit?.lastAnalysis ?? null;

  const nextScoutingDate =
    activeCycle && todayIso
      ? getNextScheduledScoutingDate(
          activeCycle.sowingDate,
          latestVisit?.visitDate,
          todayIso,
        )
      : null;

  const scheduleLookup =
    activeCycle && dasResult?.status === 'valid'
      ? lookupMaintenanceSchedule(activeCycle.crop, dasResult.das)
      : null;

  const stageTasks =
    scheduleLookup?.status === 'available'
      ? scheduleLookup.currentStage.tasks
      : [];

  const profileDistrict =
    activeCycle?.district || state?.profile?.district || 'Karnataka';
  const profileState = state?.profile?.state || 'Karnataka';
  const profileLat = state?.profile?.coordinates?.latitude;
  const profileLon = state?.profile?.coordinates?.longitude;
  const activeCropName = activeCycle?.crop ?? 'tomato';
  const activeDas = dasResult?.status === 'valid' ? dasResult.das : undefined;
  const hasActiveCycle = Boolean(activeCycle);

  const activeBlueprint = activeCycle
    ? buildCropCultivationBlueprint({
        crop: activeCycle.crop,
        district: profileDistrict,
        soilType: activeCycle.soilType,
        irrigationMethod: activeCycle.irrigationMethod,
        sowingDate: activeCycle.sowingDate,
        area: activeCycle.areaOverride ?? activeFarm?.area ?? 2,
        areaUnit: activeCycle.areaUnitOverride ?? activeFarm?.areaUnit ?? 'acres',
        liveTempC: weatherAdvisory?.current?.temperatureC,
        liveHumidityPct: weatherAdvisory?.current?.relativeHumidityPct,
      })
    : null;

  async function handleCheckWeather() {
    setCheckingWeather(true);
    try {
      const res = await fetch('/api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          district: profileDistrict || undefined,
          state: profileState || undefined,
          latitude: profileLat,
          longitude: profileLon,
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
        locationLabel: profileDistrict || 'Your Farm',
        headline: 'Weather advisory unavailable',
        advisoryText:
          'Check local sky and wind conditions before field work.',
      });
    } finally {
      setCheckingWeather(false);
    }
  }

  useEffect(() => {
    if (!snapshot.hydrated || !hasActiveCycle) return;
    let cancelled = false;
    fetch('/api/weather', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        district: profileDistrict || undefined,
        state: profileState || undefined,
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
            locationLabel: profileDistrict || 'Your Farm',
            headline: 'Weather advisory unavailable',
            advisoryText:
              'Check local sky and wind conditions before field work.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    snapshot.hydrated,
    hasActiveCycle,
    profileDistrict,
    profileState,
    profileLat,
    profileLon,
    activeCropName,
    activeDas,
  ]);

  const isLiveWeather = weatherAdvisory?.status === 'live';

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Reminders & Alerts' },
        ]}
        title="Reminders & Farm Alerts"
        description="Live weather alerts, daily crop care reminders, and latest leaf check results."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/maintenance-plan">
              <Button variant="primary">Crop Care Plan</Button>
            </Link>
            <Link href="/profile">
              <Button variant="outline">Profile</Button>
            </Link>
          </div>
        }
      />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading notifications and reminders..." />
      ) : !activeCycle ? (
        <EmptyState
          title="No notifications right now"
          description="Set up your farm and crop cycle to see upcoming scouting reminders, live weather alerts, and care advisories."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/create-account">
                <Button variant="primary">Set Up My Farm</Button>
              </Link>
              <Link href="/crop-cycles/new">
                <Button variant="outline">Create Crop Cycle</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Live Weather & Microclimate Alerts */}
          <Card>
            <CardHeader
              icon={<AgriFeatureIcon name="weather" className="h-6 w-6" />}
              title="Live Farm Weather Alerts"
              description={`Location: ${weatherAdvisory?.locationLabel ?? `${profileDistrict}, ${profileState}`}`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  {weatherAdvisory && (
                    <StatusBadge tone={isLiveWeather ? 'success' : 'warning'}>
                      {isLiveWeather ? 'Live Weather' : 'Offline Cached'}
                    </StatusBadge>
                  )}
                  <Button
                    variant="secondary"
                    disabled={checkingWeather}
                    onClick={() => void handleCheckWeather()}
                  >
                    {checkingWeather ? 'Refreshing...' : 'Refresh Weather'}
                  </Button>
                </div>
              }
            />
            {weatherAdvisory ? (
              <div className="mt-4 space-y-3">
                <Alert tone="info" title={weatherAdvisory.headline}>
                  {weatherAdvisory.advisoryText}
                </Alert>

                {weatherAdvisory.agronomicAlerts &&
                  weatherAdvisory.agronomicAlerts.length > 0 && (
                    <div className="space-y-2.5">
                      {weatherAdvisory.agronomicAlerts.map((alertItem) => (
                        <div
                          key={alertItem.id}
                          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-bold text-[var(--color-ink)]">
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
                                lang={state?.profile?.preferredLanguage}
                                text={`${alertItem.title}. ${alertItem.recommendation}`}
                              />
                            </div>
                          </div>
                          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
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
              </div>
            ) : (
              <p className="mt-3 text-sm text-[var(--color-ink-muted)]">
                Fetching live microclimate alerts...
              </p>
            )}
          </Card>

          {/* Proactive Karnataka Dataset Disease & NPK Alerts */}
          {activeBlueprint && (
            <Card>
              <CardHeader
                icon={<AgriFeatureIcon name="crop-health" className="h-6 w-6" />}
                title={`Proactive Care Alerts — ${activeBlueprint.canonicalCropName}`}
                description={`Disease prevention, watering, and NPK care for ${profileDistrict}.`}
                action={
                  <StatusBadge tone="info">
                    {activeBlueprint.proactivePreventiveTasks.length} Care Alerts
                  </StatusBadge>
                }
              />
              <ul className="mt-4 space-y-2.5">
                {activeBlueprint.proactivePreventiveTasks.map((ptask) => {
                  const saved = state?.taskReminders.find(
                    (r) => r.taskId === ptask.id,
                  );
                  const isDone = saved?.completed ?? false;
                  const dueDate =
                    saved?.reminderDate ?? ptask.dueDateIso ?? todayIso;
                  return (
                    <li
                      key={ptask.id}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-sm"
                    >
                      <div className="flex items-start gap-3 max-w-2xl">
                        <TaskCategoryIcon
                          title={ptask.title}
                          className="h-10 w-10"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[var(--color-ink)]">
                              {ptask.title}
                            </span>
                            <StatusBadge
                              tone={
                                ptask.category === 'Disease Prevention'
                                  ? 'warning'
                                  : 'info'
                              }
                            >
                              {ptask.category}
                            </StatusBadge>
                          </div>
                          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                            {ptask.description}
                          </p>
                        </div>
                      </div>
                      <StatusBadge tone={isDone ? 'success' : 'neutral'}>
                        {isDone ? 'Completed' : `Due ${dueDate}`}
                      </StatusBadge>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {/* Recent Gemini AI Scouting Diagnosis Alert */}
          <Card>
            <CardHeader
              icon={<AgriFeatureIcon name="scan-plant" className="h-6 w-6" />}
              title="Latest Leaf Health Check"
              description={
                latestVisit
                  ? `Visit Date: ${latestVisit.visitDate} • ${latestVisit.samples.length} leaf sample(s)`
                  : 'No scouting check completed yet'
              }
              action={
                latestAnalysis ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      tone={
                        latestAnalysis.dataSource === 'live-gemini-vision'
                          ? 'success'
                          : latestAnalysis.dataSource === 'offline-cached'
                            ? 'warning'
                            : 'info'
                      }
                    >
                      {latestAnalysis.dataSource === 'live-gemini-vision'
                        ? 'Live Gemini Vision'
                        : latestAnalysis.dataSource === 'offline-cached'
                          ? 'Offline Cached'
                          : 'Live Agronomy Engine'}
                    </StatusBadge>
                    <StatusBadge
                      tone={
                        latestAnalysis.severityLevel === 'none'
                          ? 'success'
                          : latestAnalysis.severityLevel === 'mild'
                            ? 'info'
                            : 'warning'
                      }
                    >
                      Severity: {latestAnalysis.severityLevel}
                    </StatusBadge>
                  </div>
                ) : (
                  <StatusBadge tone="neutral">Pending Check</StatusBadge>
                )
              }
            />
            {latestAnalysis ? (
              <div className="mt-3 space-y-2.5 text-sm">
                <p className="text-base font-bold text-[var(--color-forest-900)]">
                  {latestAnalysis.primaryDiagnosis ??
                    latestAnalysis.predictedObservation ??
                    'Healthy Canopy'}
                </p>
                <p className="text-[var(--color-ink-muted)]">
                  {latestAnalysis.bilingualSummary?.en ??
                    latestAnalysis.uncertaintyNotice}
                </p>
                {latestAnalysis.bilingualSummary?.kn && (
                  <p
                    lang="kn"
                    className="rounded-[var(--radius-md)] bg-[var(--color-leaf-50)] p-2.5 text-xs font-medium text-[var(--color-forest-900)]"
                  >
                    ಕನ್ನಡ ಸಾರಾಂಶ: {latestAnalysis.bilingualSummary.kn}
                  </p>
                )}
                {latestAnalysis.weatherProgressionRisk && (
                  <p className="text-xs text-[var(--color-ink)]">
                    <strong>Weather Disease Progression Risk:</strong>{' '}
                    {latestAnalysis.weatherProgressionRisk}
                  </p>
                )}
                <div className="pt-2">
                  <Link href="/scouting/report">
                    <Button variant="outline">View Full Diagnosis Report</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <p className="text-sm text-[var(--color-ink-muted)]">
                  Capture leaf photos to receive a context-aware Gemini vision
                  diagnosis combined with live field humidity and temperature.
                </p>
                <div className="mt-3">
                  <Link href="/scouting/capture">
                    <Button variant="primary">Run Crop Leaf Check</Button>
                  </Link>
                </div>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              icon={<AgriFeatureIcon name="camera" className="h-6 w-6" />}
              title="Weekly Scouting Reminder"
              description={`Active crop: ${activeCycle.crop.toUpperCase()}${activeCycle.variety ? ` (${activeCycle.variety})` : ''}`}
              action={
                <StatusBadge
                  tone={
                    nextScoutingDate && nextScoutingDate <= todayIso
                      ? 'warning'
                      : 'success'
                  }
                >
                  {nextScoutingDate && nextScoutingDate <= todayIso
                    ? 'Due Today'
                    : `Due ${nextScoutingDate ?? 'Soon'}`}
                </StatusBadge>
              }
            />
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              Capture leaf samples to automatically identify plant species and
              match against the 72-record Karnataka Agronomy Dataset.
            </p>
            <div className="mt-4">
              <Link href="/scouting/capture">
                <Button variant="primary">Start Crop Check</Button>
              </Link>
            </div>
          </Card>

          <Card>
            <CardHeader
              icon={<AgriFeatureIcon name="sprout" className="h-6 w-6" />}
              title="Stage Care Task Reminders"
              description={
                scheduleLookup?.status === 'available'
                  ? scheduleLookup.currentStage.stageLabel
                  : 'Current growth stage'
              }
            />
            {stageTasks.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                See the Karnataka Agronomy Blueprint alerts above for your active crop tasks.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {stageTasks.map((task) => {
                  const defaultDate =
                    addDaysIsoDate(
                      activeCycle.sowingDate,
                      task.reminderOffsetDays,
                    ) ?? todayIso;
                  const saved = state?.taskReminders.find(
                    (r) => r.taskId === task.id,
                  );
                  const isDone = saved?.completed ?? false;
                  const dueDate = saved?.reminderDate ?? defaultDate;
                  return (
                    <li
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-sm"
                    >
                      <div className="flex items-start gap-3">
                        <TaskCategoryIcon
                          title={task.title}
                          className="h-10 w-10"
                        />
                        <div>
                          <p className="font-semibold text-[var(--color-ink)]">
                            {task.title}
                          </p>
                          <p className="text-xs text-[var(--color-ink-muted)]">
                            {task.simpleExplanation}
                          </p>
                        </div>
                      </div>
                      <StatusBadge tone={isDone ? 'success' : 'info'}>
                        {isDone ? 'Completed' : `Due ${dueDate}`}
                      </StatusBadge>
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
