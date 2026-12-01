'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CropIllustration } from '@/components/ui/CropVisuals';
import { ListenButton } from '@/components/ui/ListenButton';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { StatusBadge, type BadgeTone } from '@/components/ui/StatusBadge';
import { compareScoutingVisits } from '@/lib/agronomy/scouting';
import type { AnalysisResponse, DemoScenario } from '@/lib/schemas/aiAnalysis';
import { saveDemoState } from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';

const DEMO_SCENARIO_OPTIONS: { value: DemoScenario; label: string }[] = [
  { value: 'uncertain', label: 'Demo: Not sure (needs expert)' },
  { value: 'confident', label: 'Demo: Clearer leaf pattern (Demo only)' },
  { value: 'unsupported', label: 'Demo: Unknown condition' },
  { value: 'blurry', label: 'Demo: Blurry photo' },
  { value: 'error', label: 'Demo: Service unavailable' },
];

function getSimpleTrendText(trend: string): string {
  switch (trend) {
    case 'Improving':
      return 'Looks better than last week';
    case 'Stable':
      return 'Looks similar to last week';
    case 'Worsening':
      return 'Needs another check';
    default:
      return 'Not enough checks yet';
  }
}

export default function CropCheckResultPage() {
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;

  const [demoScenario, setDemoScenario] = useState<DemoScenario>('uncertain');
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showMoreDetails, setShowMoreDetails] = useState(false);

  const sortedVisits = [...(state?.scoutingVisits ?? [])].sort((a, b) =>
    b.visitDate.localeCompare(a.visitDate),
  );
  const latestVisit = sortedVisits[0] ?? null;
  const previousVisit = latestVisit
    ? sortedVisits.slice(1).find((v) => v.cycleId === latestVisit.cycleId) ??
      null
    : null;
  const activeCycle = latestVisit
    ? state?.cropCycles.find((c) => c.id === latestVisit.cycleId) ?? null
    : null;

  const comparison = latestVisit
    ? compareScoutingVisits(latestVisit, previousVisit)
    : null;

  async function handleRunDemoCheck() {
    if (!state || !latestVisit || !activeCycle) return;
    const firstSample =
      latestVisit.samples.find((s) => s.status !== 'empty') ??
      latestVisit.samples[0];
    if (!firstSample) return;

    setRunning(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crop: activeCycle.crop,
          sampleSlot: firstSample.slot,
          fileName: firstSample.fileName ?? 'sample.jpg',
          mimeType: firstSample.mimeType ?? 'image/jpeg',
          width: firstSample.width,
          height: firstSample.height,
          demoScenario,
        }),
      });
      const data = (await response.json()) as AnalysisResponse;
      const updatedVisits = state.scoutingVisits.map((v) =>
        v.id === latestVisit.id
          ? {
              ...v,
              analysisStatus: 'demo-only' as const,
              modelVersion: data.modelVersion,
              analyzedAt: data.analyzedAt,
              lastAnalysis: data,
            }
          : v,
      );
      saveDemoState({ ...state, scoutingVisits: updatedVisits });
      notifyDemoStoreChanged();
      if (!data.ok && data.error) {
        setErrorMsg('Could not check the photos right now. Please try again.');
      }
    } catch {
      setErrorMsg('No internet connection. Try again when online.');
    } finally {
      setRunning(false);
    }
  }

  function handleAskExpert() {
    if (!state || !latestVisit) return;
    const updatedVisits = state.scoutingVisits.map((v) =>
      v.id === latestVisit.id ? { ...v, expertReviewRequested: true } : v,
    );
    saveDemoState({ ...state, scoutingVisits: updatedVisits });
    notifyDemoStoreChanged();
  }

  const lastResult = latestVisit?.lastAnalysis;
  const isUncertain =
    !lastResult || lastResult.supportStatus !== 'supported';

  const headline = !lastResult
    ? 'Photos saved — waiting for crop check'
    : lastResult.recommendedAction === 'retake-photo'
      ? 'Please take clearer leaf photos'
      : isUncertain
        ? 'Not sure — expert check recommended'
        : 'Demo preview: leaf pattern noted';

  const statusBadge: { label: string; tone: BadgeTone } = !lastResult
    ? { label: 'Not Checked Yet', tone: 'neutral' }
    : isUncertain
      ? { label: 'Uncertain (Demo)', tone: 'warning' }
      : { label: 'Demo Result Only', tone: 'info' };

  const whatWeNoticed = !lastResult
    ? 'Your photos are saved on this phone. Automatic crop checking is not connected yet.'
    : lastResult.predictedObservation ??
      'We could not read the leaf clearly from these photos.';

  const whatToDoNext =
    lastResult?.recommendedAction === 'retake-photo'
      ? 'Take another clear photo in bright daylight and avoid shadows.'
      : 'Follow your reviewed care tasks in My Crop Plan, or tap Ask an Expert for human advice.';

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Home', href: '/dashboard' },
          { label: 'Check Crop', href: '/scouting' },
          { label: 'Result' },
        ]}
        title="Crop Check Result"
        description="Simple summary of your latest crop photos."
      />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading your latest crop check..." />
      ) : !latestVisit ? (
        <EmptyState
          title="No crop check yet"
          description="Take or add 5 leaf photos to start your first crop check."
          action={
            <Link href="/scouting/capture">
              <Button variant="primary" size="lg">
                Check My Crop
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Large Plain-Language Result Card */}
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                {activeCycle && (
                  <CropIllustration
                    crop={activeCycle.crop}
                    className="h-14 w-14 shrink-0"
                  />
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={statusBadge.tone}>
                      {statusBadge.label}
                    </StatusBadge>
                    {latestVisit.expertReviewRequested && (
                      <StatusBadge tone="warning">
                        Expert review is recommended
                      </StatusBadge>
                    )}
                  </div>
                  <h2 className="mt-2 text-2xl font-bold text-[var(--color-ink)]">
                    {headline}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                    Check from {latestVisit.visitDate} •{' '}
                    {latestVisit.validSampleCount} photos saved on this phone
                  </p>
                </div>
              </div>

              <ListenButton
                size="lg"
                lang={state?.profile?.preferredLanguage}
                text={`${headline}. What we noticed: ${whatWeNoticed}. What to do next: ${whatToDoNext}`}
              />
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-subtle)]">
                  What we noticed
                </p>
                <p className="mt-1.5 text-base font-semibold leading-6 text-[var(--color-ink)]">
                  {whatWeNoticed}
                </p>
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[var(--color-leaf-100)] bg-[var(--color-leaf-50)] p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                  What to do next
                </p>
                <p className="mt-1.5 text-base font-medium leading-6 text-[var(--color-ink)]">
                  {whatToDoNext}
                </p>
              </div>
            </div>

            {/* Primary Farmer Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="lg"
                disabled={Boolean(latestVisit.expertReviewRequested)}
                onClick={handleAskExpert}
              >
                {latestVisit.expertReviewRequested
                  ? 'Expert Review Requested ✓'
                  : 'Ask an Expert'}
              </Button>
              <Link href="/scouting/capture">
                <Button variant="outline" size="lg">
                  Check Again
                </Button>
              </Link>
              <Link href="/maintenance-plan">
                <Button variant="secondary" size="lg">
                  My Crop Plan
                </Button>
              </Link>
            </div>

            {/* More Details (Technical, Confidence, Comparison, Demo Preview) */}
            <div className="mt-6 border-t border-[var(--color-border)] pt-4">
              <button
                type="button"
                aria-expanded={showMoreDetails}
                onClick={() => setShowMoreDetails((prev) => !prev)}
                className="inline-flex min-h-12 items-center text-sm font-semibold text-[var(--color-forest-700)] hover:underline"
              >
                {showMoreDetails ? 'Hide details' : 'More details'}
              </button>

              {showMoreDetails && (
                <div className="mt-4 space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
                  {comparison && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-semibold text-[var(--color-ink)]">
                        Compared to earlier check:
                      </span>
                      <StatusBadge tone="neutral">
                        {previousVisit
                          ? getSimpleTrendText(comparison.trend)
                          : 'No earlier photo to compare'}
                      </StatusBadge>
                    </div>
                  )}

                  {lastResult && (
                    <div className="space-y-1 text-xs text-[var(--color-ink-muted)]">
                      <p>
                        Confidence:{' '}
                        {lastResult.confidenceScore != null
                          ? `${Math.round(lastResult.confidenceScore * 100)}% (Demo only — not a confirmed diagnosis)`
                          : 'Not scored'}
                      </p>
                      <p>Model version: {lastResult.modelVersion}</p>
                      <p>Checked at: {lastResult.analyzedAt}</p>
                    </div>
                  )}

                  <Alert tone="info" title="Safety Notice">
                    Chemical, dosage, or treatment instructions are never shown
                    automatically and require expert review.
                  </Alert>

                  <div className="border-t border-[var(--color-border)] pt-4">
                    <p className="text-sm font-bold text-[var(--color-ink)]">
                      Preview Demo Result (Demo Only)
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                      Automatic leaf analysis is not connected yet. Preview how
                      demo states behave.
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:items-end">
                      <Select
                        label="Demo Example"
                        value={demoScenario}
                        onChange={(e) =>
                          setDemoScenario(e.target.value as DemoScenario)
                        }
                        options={DEMO_SCENARIO_OPTIONS}
                      />
                      <Button
                        variant="secondary"
                        disabled={running}
                        onClick={handleRunDemoCheck}
                      >
                        {running ? 'Checking...' : 'Show Demo Result'}
                      </Button>
                    </div>
                    {errorMsg && (
                      <div className="mt-3">
                        <ErrorState
                          description={errorMsg}
                          onRetry={handleRunDemoCheck}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
