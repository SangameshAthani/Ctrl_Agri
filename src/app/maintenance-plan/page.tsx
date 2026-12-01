'use client';

import Link from 'next/link';
import { useState } from 'react';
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
import { lookupMaintenanceSchedule } from '@/lib/agronomy/maintenanceSchedule';
import { upsertTaskReminder } from '@/lib/agronomy/reminders';
import {
  createRealisticDemoWorkspace,
  saveDemoState,
} from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';
import type { WeatherAdvisoryResponse } from '@/lib/weather/weatherService';

export default function MaintenancePlanPage() {
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;

  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [simulateMissingSchedule, setSimulateMissingSchedule] = useState(false);
  const [expertAsked, setExpertAsked] = useState(false);
  const [showScheduleDetails, setShowScheduleDetails] = useState(false);

  const [weatherResponse, setWeatherResponse] =
    useState<WeatherAdvisoryResponse | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);

  const cropCycles = state?.cropCycles ?? [];
  const activeCycle =
    cropCycles.find((c) => c.id === selectedCycleId) ?? cropCycles[0] ?? null;

  const todayIso = snapshot.hydrated ? getTodayIsoDate() : '';
  const dasResult =
    activeCycle && todayIso
      ? calculateDaysAfterSowing(activeCycle.sowingDate, todayIso)
      : null;

  const scheduleLookup =
    activeCycle && dasResult?.status === 'valid'
      ? lookupMaintenanceSchedule(
          activeCycle.crop,
          dasResult.das,
          simulateMissingSchedule,
        )
      : null;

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

  async function handleFetchWeather(simulateUnavailable: boolean) {
    setWeatherLoading(true);
    try {
      const res = await fetch('/api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          district: state?.profile?.district ?? 'Nashik',
          state: state?.profile?.state ?? 'Maharashtra',
          simulateUnavailable,
        }),
      });
      const data = (await res.json()) as WeatherAdvisoryResponse;
      setWeatherResponse(data);
    } catch {
      setWeatherResponse({
        status: 'unavailable',
        providerName: 'Weather Service Unavailable',
        updatedAt: null,
        locationLabel: state?.profile?.district ?? 'Unknown',
        headline: 'Weather not available right now',
        advisoryText:
          'Check local sky and wind conditions before working in the field.',
      });
    } finally {
      setWeatherLoading(false);
    }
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
        setNotifStatus(
          'Permission granted. Background push alerts are not connected yet.',
        );
      } else {
        setNotifStatus(
          'Alerts were not turned on. You can still see due dates right here.',
        );
      }
    } catch {
      setNotifStatus('Could not check alert permission in this browser.');
    }
  }

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Home', href: '/dashboard' },
          { label: 'My Plan' },
        ]}
        title="My Crop Plan"
        description="Simple weekly care tasks for your crop."
      />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading your crop plan..." />
      ) : !state || !activeCycle ? (
        <EmptyState
          title="No crop plan yet"
          description="Set up your farm and crop first, or try the demo farm."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/create-account">
                <Button variant="primary" size="lg">
                  Set Up My Farm
                </Button>
              </Link>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => {
                  const res = saveDemoState(createRealisticDemoWorkspace(true));
                  if (res.ok) notifyDemoStoreChanged();
                }}
              >
                Try Demo Farm
              </Button>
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
                {simulateMissingSchedule && (
                  <Button
                    variant="outline"
                    onClick={() => setSimulateMissingSchedule(false)}
                  >
                    Back to Tasks
                  </Button>
                )}
              </div>
            </Card>
          ) : (
            <Card>
              <CardHeader
                title={`This Week: ${scheduleLookup.currentStage.stageLabel}`}
                description="Tap Mark Done when you finish a task, or Listen to hear it."
                action={
                  <StatusBadge tone="info">
                    {scheduleLookup.schedule.isDemoPlaceholder
                      ? 'Demo Schedule'
                      : 'Reviewed'}
                  </StatusBadge>
                }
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
                            <p
                              className={`text-lg font-bold ${
                                isCompleted
                                  ? 'line-through text-[var(--color-ink-subtle)]'
                                  : 'text-[var(--color-ink)]'
                              }`}
                            >
                              {task.title}
                            </p>
                            <p className="mt-1 text-base leading-6 text-[var(--color-ink-muted)]">
                              {task.simpleExplanation}
                            </p>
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
                          text={`${task.title}. ${task.simpleExplanation}`}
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
                    <div className="pt-1">
                      <Button
                        variant="ghost"
                        onClick={() => setSimulateMissingSchedule(true)}
                      >
                        Test Missing Schedule State
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Weather & Reminders */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Weather"
                description="Live weather is not connected yet."
                action={
                  <StatusBadge tone="neutral">Not available yet</StatusBadge>
                }
              />
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    disabled={weatherLoading}
                    onClick={() => handleFetchWeather(false)}
                  >
                    {weatherLoading ? 'Checking...' : 'Check Weather'}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={weatherLoading}
                    onClick={() => handleFetchWeather(true)}
                  >
                    Test Unavailable
                  </Button>
                </div>
                {weatherResponse &&
                  (weatherResponse.status === 'unavailable' ? (
                    <ErrorState
                      title={weatherResponse.headline}
                      description={weatherResponse.advisoryText}
                      onRetry={() => handleFetchWeather(false)}
                    />
                  ) : (
                    <Alert tone="info" title={weatherResponse.headline}>
                      {weatherResponse.advisoryText}
                    </Alert>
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
