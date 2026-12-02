'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { TaskCategoryIcon } from '@/components/ui/CropVisuals';
import { ListenButton } from '@/components/ui/ListenButton';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  addDaysIsoDate,
  calculateDaysAfterSowing,
  getTodayIsoDate,
} from '@/lib/agronomy/das';
import { buildCropCultivationBlueprint } from '@/lib/agronomy-dataset';
import { lookupMaintenanceSchedule } from '@/lib/agronomy/maintenanceSchedule';
import { upsertTaskReminder } from '@/lib/agronomy/reminders';
import { saveDemoState } from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';
import type { WeatherAdvisoryResponse } from '@/lib/weather/weatherService';

function getTaskWeatherAdaptation(
  taskTitle: string,
  weather: WeatherAdvisoryResponse | null,
): { badge: string; tone: 'info' | 'warning' | 'success'; note: string } | null {
  if (!weather?.current) return null;
  const lower = taskTitle.toLowerCase();
  const {
    windSpeedKmh,
    precipitationProbabilityPct,
    precipitationMm,
    relativeHumidityPct,
    evapotranspirationMm,
  } = weather.current;

  if (
    lower.includes('spray') ||
    lower.includes('leaf') ||
    lower.includes('pest') ||
    lower.includes('spot') ||
    lower.includes('check') ||
    lower.includes('prevention') ||
    lower.includes('disease')
  ) {
    if (windSpeedKmh >= 15) {
      return {
        badge: `Pause Spraying (Wind ${windSpeedKmh} km/h)`,
        tone: 'warning',
        note: 'High wind drift risk right now — schedule foliar application for calm early morning hours (< 12 km/h).',
      };
    }
    if (precipitationProbabilityPct >= 60 || precipitationMm >= 5) {
      return {
        badge: `Rain Window (${precipitationProbabilityPct}% chance)`,
        tone: 'warning',
        note: 'Upcoming rainfall may wash off foliar sprays — inspect lower canopy drainage first.',
      };
    }
    if (relativeHumidityPct >= 80) {
      return {
        badge: `High Humidity (${relativeHumidityPct}% RH)`,
        tone: 'warning',
        note: 'Elevated fungal leaf-wetness risk — prioritize lower-leaf scouting and canopy airflow.',
      };
    }
  }

  if (
    lower.includes('water') ||
    lower.includes('moisture') ||
    lower.includes('soil') ||
    lower.includes('irrigat')
  ) {
    if (precipitationProbabilityPct >= 60 || precipitationMm >= 8) {
      return {
        badge: `Reduce Irrigation (${precipitationMm}mm rain expected)`,
        tone: 'info',
        note: 'Natural rainfall forecasted — delay heavy irrigation to prevent root-zone waterlogging.',
      };
    }
    if (evapotranspirationMm >= 5.2) {
      return {
        badge: `High ET₀ (${evapotranspirationMm} mm/d)`,
        tone: 'warning',
        note: 'High evapotranspiration demand — irrigate during early morning or evening to reduce moisture stress.',
      };
    }
    return {
      badge: 'Optimal Irrigation Window',
      tone: 'success',
      note: `Balanced soil moisture demand (ET₀ ${evapotranspirationMm} mm/day).`,
    };
  }

  return null;
}

export default function MaintenancePlanPage() {
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;

  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [expertAsked, setExpertAsked] = useState(false);
  const [showScheduleDetails, setShowScheduleDetails] = useState(false);

  const [weatherResponse, setWeatherResponse] =
    useState<WeatherAdvisoryResponse | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);

  const cropCycles = state?.cropCycles ?? [];
  const activeCycle =
    cropCycles.find((c) => c.id === selectedCycleId) ?? cropCycles[0] ?? null;
  const activeFarm = activeCycle
    ? state?.farms.find((f) => f.id === activeCycle.farmId) ?? null
    : null;

  const todayIso = snapshot.hydrated ? getTodayIsoDate() : '';
  const dasResult =
    activeCycle && todayIso
      ? calculateDaysAfterSowing(activeCycle.sowingDate, todayIso)
      : null;

  const scheduleLookup =
    activeCycle && dasResult?.status === 'valid'
      ? lookupMaintenanceSchedule(activeCycle.crop, dasResult.das, false)
      : null;

  const activeBlueprint = activeCycle
    ? buildCropCultivationBlueprint({
        crop: activeCycle.crop,
        district:
          activeCycle.district || state?.profile?.district || 'Karnataka',
        soilType: activeCycle.soilType,
        irrigationMethod: activeCycle.irrigationMethod,
        sowingDate: activeCycle.sowingDate,
        area: activeCycle.areaOverride ?? activeFarm?.area ?? 2,
        areaUnit: activeCycle.areaUnitOverride ?? activeFarm?.areaUnit ?? 'acres',
        liveTempC: weatherResponse?.current?.temperatureC,
        liveHumidityPct: weatherResponse?.current?.relativeHumidityPct,
      })
    : null;

  const latestVisit = activeCycle
    ? [...(state?.scoutingVisits ?? [])]
        .filter((v) => v.cycleId === activeCycle.id)
        .sort((a, b) => b.visitDate.localeCompare(a.visitDate))[0] ?? null
    : null;
  const latestAnalysis = latestVisit?.lastAnalysis ?? null;

  const profileDistrict =
    activeCycle?.district ||
    state?.profile?.district?.trim() ||
    'Karnataka';
  const profileState = state?.profile?.state?.trim() || 'Karnataka';
  const profileLat = state?.profile?.coordinates?.latitude;
  const profileLon = state?.profile?.coordinates?.longitude;
  const activeCropName = activeCycle?.crop ?? 'tomato';
  const activeDas = dasResult?.status === 'valid' ? dasResult.das : undefined;
  const hasActiveCycle = Boolean(activeCycle);

  async function handleFetchWeather() {
    setWeatherLoading(true);
    try {
      const res = await fetch('/api/weather', {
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
      });
      const data = (await res.json()) as WeatherAdvisoryResponse;
      setWeatherResponse(data);
    } catch {
      setWeatherResponse({
        status: 'unavailable',
        providerName: 'Weather Service Unavailable',
        updatedAt: null,
        locationLabel: profileDistrict,
        headline: 'Weather not available right now • ಹವಾಮಾನ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ',
        advisoryText:
          'Check local sky and wind conditions before working in the field.',
      });
    } finally {
      setWeatherLoading(false);
    }
  }

  useEffect(() => {
    if (!snapshot.hydrated || !hasActiveCycle) return;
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
        if (!cancelled) setWeatherResponse(data);
      })
      .catch(() => {
        if (!cancelled) {
          setWeatherResponse({
            status: 'unavailable',
            providerName: 'Weather Service Unavailable',
            updatedAt: null,
            locationLabel: profileDistrict,
            headline: 'Weather not available right now • ಹವಾಮಾನ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ',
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
    hasActiveCycle,
    profileDistrict,
    profileState,
    profileLat,
    profileLon,
    activeCropName,
    activeDas,
  ]);

  function handleReminderAction(
    taskId: string,
    defaultReminderDate: string,
    action: 'complete' | 'reopen' | 'snooze',
  ) {
    if (!state || !todayIso) return;
    const nextReminders = upsertTaskReminder(state.taskReminders, {
      taskId,
      defaultReminderDate,
      action,
      snoozeDays: 2,
      todayIso,
    });
    saveDemoState({ ...state, taskReminders: nextReminders });
    notifyDemoStoreChanged();
  }

  async function handleRequestNotificationPermission() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus(
        'Phone alerts are not supported in this browser. Your in-app task dates still work.',
      );
      return;
    }
    try {
      const permission = await window.Notification.requestPermission();
      if (permission === 'granted') {
        setNotifStatus('Browser notifications enabled for crop care tasks.');
      } else {
        setNotifStatus(
          'Alerts were not turned on. You can still see due dates right here.',
        );
      }
    } catch {
      setNotifStatus('Could not check alert permission in this browser.');
    }
  }

  const isLiveWeather = weatherResponse?.status === 'live';

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Home', href: '/dashboard' },
          { label: 'My Plan' },
        ]}
        title="My Crop Plan"
        description="Dynamic weekly care tasks adapted to live hyper-local weather windows and Gemini leaf diagnostics."
      />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading your crop plan..." />
      ) : !state || !activeCycle ? (
        <EmptyState
          title="No crop plan yet"
          description="Set up your farm plot and start your first crop cycle to receive stage-based irrigation, nutrient, and IPM care tasks."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/create-account">
                <Button variant="primary" size="lg">
                  Set Up My Farm
                </Button>
              </Link>
              <Link href="/crop-cycles/new">
                <Button variant="secondary" size="lg">
                  Start New Crop Cycle
                </Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Crop Switcher */}
          {cropCycles.length > 1 && (
            <Card>
              <Select
                label="Choose Crop"
                value={activeCycle.id}
                onChange={(e) => {
                  setSelectedCycleId(e.target.value);
                  setExpertAsked(false);
                }}
                options={cropCycles.map((c) => ({
                  value: c.id,
                  label: `${c.crop.charAt(0).toUpperCase() + c.crop.slice(1)} — Planted ${c.sowingDate}`,
                }))}
              />
            </Card>
          )}

          {/* Unified Agronomic Context: Live Weather + Recent Gemini Diagnosis */}
          <Card>
            <CardHeader
              title="Unified Agronomic Context (Weather + Crop Stress)"
              description="Your care plan automatically adapts irrigation, scouting, and spray tasks to real weather windows and recent leaf checks."
              action={
                <div className="flex flex-wrap items-center gap-2">
                  {weatherResponse && (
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

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-subtle)]">
                  Live Microclimate Window ({weatherResponse?.locationLabel ?? profileDistrict})
                </p>
                {weatherResponse?.current ? (
                  <>
                    <p className="mt-1 text-base font-bold text-[var(--color-ink)]">
                      {weatherResponse.headline}
                    </p>
                    <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                      {weatherResponse.advisoryText}
                    </p>
                    <p className="mt-2 text-xs font-semibold text-[var(--color-forest-900)]">
                      Leaf Wetness: {weatherResponse.current.leafWetnessRisk.toUpperCase()} •
                      Dew Point: {weatherResponse.current.dewPointC}°C • ET₀:{' '}
                      {weatherResponse.current.evapotranspirationMm} mm/day
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                    {weatherLoading
                      ? 'Loading real-time field weather window...'
                      : weatherResponse?.advisoryText ??
                        'Check weather below to adapt tasks.'}
                  </p>
                )}
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-leaf-50)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-forest-900)]">
                    Latest Crop Diagnosis ({latestVisit?.visitDate ?? 'No check yet'})
                  </p>
                  {latestAnalysis && (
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
                  )}
                </div>
                {latestAnalysis ? (
                  <>
                    <p className="mt-1 text-base font-bold text-[var(--color-forest-900)]">
                      {latestAnalysis.primaryDiagnosis ??
                        latestAnalysis.predictedObservation ??
                        'Healthy Canopy'}
                    </p>
                    {latestAnalysis.weatherProgressionRisk && (
                      <p className="mt-1 text-xs text-[var(--color-ink)]">
                        <strong>Weather Progression Risk:</strong>{' '}
                        {latestAnalysis.weatherProgressionRisk}
                      </p>
                    )}
                    {latestAnalysis.prioritizedTreatmentSteps?.cultural?.[0] && (
                      <p className="mt-1.5 text-xs font-semibold text-[var(--color-forest-800)]">
                        Priority Cultural Step:{' '}
                        {latestAnalysis.prioritizedTreatmentSteps.cultural[0]}
                      </p>
                    )}
                  </>
                ) : (
                  <div className="mt-1">
                    <p className="text-sm text-[var(--color-ink-muted)]">
                      No recent leaf check recorded for this crop cycle. Run a
                      weekly check to adapt your care plan to detected plant
                      stress.
                    </p>
                    <Link
                      href="/scouting/capture"
                      className="mt-2 inline-block text-xs font-bold text-[var(--color-forest-800)] underline"
                    >
                      Run Gemini Leaf Check →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Tasks */}
          {dasResult?.status !== 'valid' ? (
            <Alert tone="warning" title="Check your planted date">
              {dasResult?.message ??
                'Update the planted date in More -> My Crop Cycles.'}
            </Alert>
          ) : !scheduleLookup || scheduleLookup.status === 'missing' ? (
            <Card>
              <CardHeader
                title="No reviewed task is available for this crop stage"
                action={<StatusBadge tone="warning">Needs Expert</StatusBadge>}
              />
              <p className="mt-2 text-sm leading-6 text-[var(--color-ink-muted)]">
                We only show tasks that have been reviewed and approved. You can
                ask an expert for guidance on your {activeCycle.crop} crop.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  disabled={expertAsked}
                  onClick={() => setExpertAsked(true)}
                >
                  {expertAsked ? 'Expert Help Requested ✓' : 'Ask an Expert'}
                </Button>
              </div>
            </Card>
          ) : (
            <Card>
              <CardHeader
                title={`This Week: ${scheduleLookup.currentStage.stageLabel}`}
                description="Tap Mark Done when you finish a task, or Listen to hear it."
                action={<StatusBadge tone="success">Agronomy Reviewed</StatusBadge>}
              />

              <ul className="mt-5 space-y-4">
                {scheduleLookup.currentStage.tasks.map((task) => {
                  const defaultDate =
                    addDaysIsoDate(
                      activeCycle.sowingDate,
                      task.reminderOffsetDays,
                    ) ?? todayIso;
                  const saved = state.taskReminders.find(
                    (r) => r.taskId === task.id,
                  );
                  const isCompleted = saved?.completed ?? false;
                  const reminderDate = saved?.reminderDate ?? defaultDate;
                  const adaptation = getTaskWeatherAdaptation(
                    task.title,
                    weatherResponse,
                  );

                  return (
                    <li
                      key={task.id}
                      className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-start gap-3.5">
                          <TaskCategoryIcon
                            title={task.title}
                            className="h-12 w-12"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p
                                className={`text-lg font-bold ${
                                  isCompleted
                                    ? 'line-through text-[var(--color-ink-subtle)]'
                                    : 'text-[var(--color-ink)]'
                                }`}
                              >
                                {task.title}
                              </p>
                              {adaptation && (
                                <StatusBadge tone={adaptation.tone}>
                                  {adaptation.badge}
                                </StatusBadge>
                              )}
                            </div>
                            <p className="mt-1 text-base leading-6 text-[var(--color-ink-muted)]">
                              {task.simpleExplanation}
                            </p>
                            {adaptation && (
                              <p className="mt-1.5 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-forest-900)]">
                                <strong>Live Weather Window:</strong>{' '}
                                {adaptation.note}
                              </p>
                            )}
                          </div>
                        </div>
                        <StatusBadge tone={isCompleted ? 'success' : 'neutral'}>
                          {isCompleted ? 'Done ✓' : `Do by ${reminderDate}`}
                        </StatusBadge>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2.5">
                        <Button
                          variant={isCompleted ? 'outline' : 'primary'}
                          size="lg"
                          onClick={() =>
                            handleReminderAction(
                              task.id,
                              defaultDate,
                              isCompleted ? 'reopen' : 'complete',
                            )
                          }
                        >
                          {isCompleted ? 'Undo' : 'Mark Done'}
                        </Button>
                        {!isCompleted && (
                          <Button
                            variant="outline"
                            size="lg"
                            onClick={() =>
                              handleReminderAction(
                                task.id,
                                defaultDate,
                                'snooze',
                              )
                            }
                          >
                            Remind me later
                          </Button>
                        )}
                        <ListenButton
                          size="lg"
                          lang={state.profile?.preferredLanguage}
                          text={`${task.title}. ${task.simpleExplanation}${adaptation ? ` ${adaptation.note}` : ''}`}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-5 border-t border-[var(--color-border)] pt-3">
                <button
                  type="button"
                  aria-expanded={showScheduleDetails}
                  onClick={() => setShowScheduleDetails((prev) => !prev)}
                  className="text-sm font-semibold text-[var(--color-forest-700)] hover:underline"
                >
                  {showScheduleDetails ? 'Hide details' : 'More details'}
                </button>
                {showScheduleDetails && (
                  <div className="mt-3 space-y-2 text-xs text-[var(--color-ink-muted)]">
                    <p>
                      Source: {scheduleLookup.schedule.sourceName} (Version{' '}
                      {scheduleLookup.schedule.version}, Reviewed{' '}
                      {scheduleLookup.schedule.reviewedAt})
                    </p>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Karnataka Dataset Proactive Disease Prevention, NPK Split & Irrigation Tasks */}
          {activeBlueprint && (
            <Card>
              <CardHeader
                title={`Karnataka Agronomy Blueprint Tasks: ${activeBlueprint.canonicalCropName}`}
                description={`Proactive disease prevention, critical irrigation windows (${activeBlueprint.irrigationPlan.recommendedMethod}, ${activeBlueprint.irrigationPlan.waterRequirementMm} mm), and NPK split doses scaled to ${activeBlueprint.fertilizerPlan.enteredArea} ${activeBlueprint.fertilizerPlan.enteredAreaUnit}.`}
                action={
                  <StatusBadge tone="success">
                    Karnataka Agronomy KB
                  </StatusBadge>
                }
              />
              <ul className="mt-4 space-y-3.5">
                {activeBlueprint.proactivePreventiveTasks.map((ptask) => {
                  const defaultDate = ptask.dueDateIso ?? todayIso;
                  const saved = state.taskReminders.find(
                    (r) => r.taskId === ptask.id,
                  );
                  const isCompleted = saved?.completed ?? false;
                  const reminderDate = saved?.reminderDate ?? defaultDate;
                  const adaptation = getTaskWeatherAdaptation(
                    ptask.title,
                    weatherResponse,
                  );

                  return (
                    <li
                      key={ptask.id}
                      className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge
                              tone={
                                ptask.category === 'Disease Prevention'
                                  ? 'warning'
                                  : ptask.category === 'Critical Irrigation'
                                    ? 'info'
                                    : 'success'
                              }
                            >
                              {ptask.category}
                            </StatusBadge>
                            {adaptation && (
                              <StatusBadge tone={adaptation.tone}>
                                {adaptation.badge}
                              </StatusBadge>
                            )}
                          </div>
                          <p
                            className={`mt-1.5 text-base font-bold ${
                              isCompleted
                                ? 'line-through text-[var(--color-ink-subtle)]'
                                : 'text-[var(--color-ink)]'
                            }`}
                          >
                            {ptask.title}
                          </p>
                          <p className="mt-1 text-sm leading-6 text-[var(--color-ink-muted)]">
                            {ptask.description}
                          </p>
                        </div>
                        <StatusBadge tone={isCompleted ? 'success' : 'neutral'}>
                          {isCompleted ? 'Done ✓' : `Target ${reminderDate}`}
                        </StatusBadge>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          variant={isCompleted ? 'outline' : 'primary'}
                          onClick={() =>
                            handleReminderAction(
                              ptask.id,
                              defaultDate,
                              isCompleted ? 'reopen' : 'complete',
                            )
                          }
                        >
                          {isCompleted ? 'Undo' : 'Mark Done'}
                        </Button>
                        <ListenButton
                          lang={state.profile?.preferredLanguage}
                          text={`${ptask.title}. ${ptask.description}`}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {/* Weather & Reminders */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Hyper-Local Weather & Spray Window"
                description={
                  weatherResponse
                    ? `${weatherResponse.locationLabel} • ${weatherResponse.providerName}`
                    : 'Live Open-Meteo agricultural weather telemetry'
                }
                action={
                  <StatusBadge
                    tone={
                      weatherResponse
                        ? isLiveWeather
                          ? 'success'
                          : 'warning'
                        : 'neutral'
                    }
                  >
                    {weatherResponse
                      ? isLiveWeather
                        ? 'Live Weather'
                        : 'Offline Cached'
                      : 'Checking...'}
                  </StatusBadge>
                }
              />
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    disabled={weatherLoading}
                    onClick={() => void handleFetchWeather()}
                  >
                    {weatherLoading ? 'Checking...' : 'Refresh Live Weather'}
                  </Button>
                </div>
                {weatherResponse &&
                  (weatherResponse.status === 'unavailable' ? (
                    <ErrorState
                      title={weatherResponse.headline}
                      description={weatherResponse.advisoryText}
                      onRetry={() => void handleFetchWeather()}
                    />
                  ) : (
                    <div className="space-y-2">
                      <Alert tone="info" title={weatherResponse.headline}>
                        {weatherResponse.advisoryText}
                      </Alert>
                      {weatherResponse.agronomicAlerts?.map((a) => (
                        <div
                          key={a.id}
                          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs"
                        >
                          <p className="font-bold text-[var(--color-ink)]">
                            {a.title}
                          </p>
                          <p className="mt-0.5 text-[var(--color-ink-muted)]">
                            {a.recommendation}
                          </p>
                        </div>
                      ))}
                    </div>
                  ))}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Phone Reminders"
                description="Optional reminder alerts in this browser."
              />
              <div className="mt-4 space-y-3">
                <Button
                  variant="outline"
                  onClick={handleRequestNotificationPermission}
                >
                  Turn On Browser Alerts (Optional)
                </Button>
                {notifStatus && (
                  <Alert tone="info" title="Reminder Status">
                    {notifStatus}
                  </Alert>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
