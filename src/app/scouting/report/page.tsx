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
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { StatusBadge, type BadgeTone } from '@/components/ui/StatusBadge';
import { calculateDaysAfterSowing } from '@/lib/agronomy/das';
import { compareScoutingVisits } from '@/lib/agronomy/scouting';
import type { AnalysisResponse } from '@/lib/schemas/aiAnalysis';
import { saveDemoState } from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';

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

  const [runningAi, setRunningAi] = useState(false);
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

  async function handleRunAiAnalysis() {
    if (!state || !latestVisit) return;
    const firstSample =
      latestVisit.samples.find((s) => s.status !== 'empty') ??
      latestVisit.samples[0];
    if (!firstSample) return;

    const dasCheck = activeCycle
      ? calculateDaysAfterSowing(
          activeCycle.sowingDate,
          latestVisit.visitDate,
        )
      : { status: 'valid' as const, das: 35 };

    setRunningAi(true);
    setErrorMsg(null);
    try {
      const validSamples = latestVisit.samples.filter(
        (s) => s.status !== 'empty',
      );
      const response = await fetch('/api/analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crop:
            activeCycle?.crop ??
            latestVisit.lastAnalysis?.detectedPlant?.cropId ??
            'auto',
          das: dasCheck.status === 'valid' ? dasCheck.das : undefined,
          sampleSlot: firstSample.slot,
          fileName: firstSample.fileName ?? 'sample.jpg',
          mimeType: firstSample.mimeType ?? 'image/jpeg',
          width: firstSample.width,
          height: firstSample.height,
          sampleImages: validSamples.map((s) => ({
            slot: s.slot,
            fileName: s.fileName ?? `sample-${s.slot}.jpg`,
            mimeType: s.mimeType ?? 'image/jpeg',
            width: s.width,
            height: s.height,
            fieldZone: s.fieldZone,
            observationNote: s.observationNote,
          })),
          notes: latestVisit.visitNotes,
          district: state.profile?.district?.trim() || 'Karnataka',
          state: state.profile?.state?.trim() || 'Karnataka',
          latitude: state.profile?.coordinates?.latitude,
          longitude: state.profile?.coordinates?.longitude,
        }),
      });
      const data = (await response.json()) as AnalysisResponse;
      const updatedVisits = state.scoutingVisits.map((v) =>
        v.id === latestVisit.id
          ? {
              ...v,
              analysisStatus: 'ai-analyzed' as const,
              modelVersion: data.modelVersion,
              analyzedAt: data.analyzedAt,
              lastAnalysis: data,
              observedHealthScore: data.observedHealthScore,
            }
          : v,
      );
      saveDemoState({ ...state, scoutingVisits: updatedVisits });
      notifyDemoStoreChanged();
      if (!data.ok && data.error) {
        setErrorMsg(
          'Could not analyze the photos right now. Please try again. • ಫೋಟೋಗಳನ್ನು ವಿಶ್ಲೇಷಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        );
      }
    } catch {
      setErrorMsg(
        'No internet connection. Please connect to the internet and retry analysis. • ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವಿಲ್ಲ. ಆನ್‌ಲೈನ್ ಆದಾಗ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
      );
    } finally {
      setRunningAi(false);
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
  const detectedPlant = lastResult?.detectedPlant;
  const datasetMatch = lastResult?.datasetMatch;
  const isUncertain =
    !lastResult || lastResult.supportStatus !== 'supported';

  const headline = !lastResult
    ? 'Photos saved — tap Run AI Crop Analysis below'
    : lastResult.recommendedAction === 'retake-photo'
      ? 'Please take clearer leaf photos'
      : isUncertain
        ? 'Not sure — expert check recommended'
        : 'Original Plant Identified & Karnataka Dataset Diagnosis Complete';

  const statusBadge: { label: string; tone: BadgeTone } = !lastResult
    ? { label: 'Offline Cached (Unchecked)', tone: 'neutral' }
    : isUncertain
      ? { label: 'Needs Expert Review', tone: 'warning' }
      : lastResult.dataSource === 'live-gemini-vision'
        ? { label: 'Live Gemini Vision + Karnataka KB', tone: 'success' }
        : { label: 'Karnataka Agronomy Engine', tone: 'success' };

  const whatWeNoticed = !lastResult
    ? 'Your photos are saved. Tap "Run AI Crop Analysis" below to generate a context-aware disease diagnosis and care advice.'
    : lastResult.primaryDiagnosis ??
      lastResult.predictedObservation ??
      'We could not read the leaf clearly from these photos.';

  const whatToDoNext =
    lastResult?.recommendedAction === 'retake-photo'
      ? 'Take another clear photo in bright daylight and avoid shadows.'
      : lastResult?.treatmentAdvice && lastResult.treatmentAdvice.length > 0
        ? lastResult.treatmentAdvice.join(' ')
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
        description="Automatic original plant detection, Karnataka Agronomy Dataset disease match, weather trigger correlation, and bilingual dosage guidance."
      />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading your latest crop check..." />
      ) : !latestVisit ? (
        <EmptyState
          title="No crop check yet"
          description="Take or upload a leaf photo to automatically detect the original plant species and diagnose diseases."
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
                <CropIllustration
                  crop={
                    activeCycle?.crop ??
                    detectedPlant?.cropId ??
                    'tomato'
                  }
                  className="h-14 w-14 shrink-0"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={statusBadge.tone}>
                      {statusBadge.label}
                    </StatusBadge>
                    {lastResult?.severityLevel && (
                      <StatusBadge
                        tone={
                          lastResult.severityLevel === 'none'
                            ? 'success'
                            : lastResult.severityLevel === 'mild'
                              ? 'info'
                              : 'warning'
                        }
                      >
                        Severity: {lastResult.severityLevel}
                      </StatusBadge>
                    )}
                    {lastResult?.confidenceScore != null && (
                      <StatusBadge tone="neutral">
                        Confidence:{' '}
                        {Math.round(lastResult.confidenceScore * 100)}%
                      </StatusBadge>
                    )}
                    {typeof latestVisit.observedHealthScore === 'number' && (
                      <StatusBadge tone="neutral">
                        Health Score: {latestVisit.observedHealthScore}/100
                      </StatusBadge>
                    )}
                    {latestVisit.expertReviewRequested && (
                      <StatusBadge tone="warning">
                        Expert review requested
                      </StatusBadge>
                    )}
                  </div>
                  <h2 className="mt-2 text-2xl font-bold text-[var(--color-ink)]">
                    {headline}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                    Check from {latestVisit.visitDate} •{' '}
                    {latestVisit.validSampleCount} photo(s) recorded
                  </p>
                </div>
              </div>

              <ListenButton
                size="lg"
                lang={state?.profile?.preferredLanguage}
                text={`${headline}. What we noticed: ${whatWeNoticed}. What to do next: ${whatToDoNext}`}
              />
            </div>

            {detectedPlant && (
              <div className="mt-5 rounded-[var(--radius-lg)] border-2 border-[var(--color-forest-700)] bg-[var(--color-leaf-50)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-forest-900)]">
                      1. Detected Original Plant / Crop Species
                    </p>
                    <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">
                      {detectedPlant.cropName}{' '}
                      <span className="text-sm font-semibold text-[var(--color-forest-800)]">
                        ({detectedPlant.cropCategory})
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone="success">
                      {detectedPlant.wasAutoDetected
                        ? 'Auto-Detected from Photo'
                        : 'Verified Crop Match'}
                    </StatusBadge>
                    <StatusBadge tone="info">
                      {Math.round(detectedPlant.identificationConfidence * 100)}% Plant ID Confidence
                    </StatusBadge>
                    {datasetMatch && (
                      <StatusBadge tone="neutral">
                        Record: {datasetMatch.recordId}
                      </StatusBadge>
                    )}
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-[var(--color-ink-muted)]">
                  <strong>Karnataka Regions:</strong> {detectedPlant.karnatakaRegions} •{' '}
                  <strong>Season:</strong> {detectedPlant.season}
                  {detectedPlant.optimalSoilPh
                    ? ` • Optimal Soil pH: ${detectedPlant.optimalSoilPh} • Optimal Temp: ${detectedPlant.optimalTempC}°C`
                    : ''}
                </p>
              </div>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-subtle)]">
                  2. Health Status &amp; Exact Dataset Disease Match
                </p>
                <p className="mt-1.5 text-base font-bold leading-6 text-[var(--color-ink)]">
                  {whatWeNoticed}
                </p>
                {datasetMatch && (
                  <div className="mt-2.5 space-y-1 rounded-[var(--radius-md)] bg-[var(--color-surface)] p-2.5 text-xs">
                    <p>
                      <strong>Pathogen &amp; Causal Agent:</strong>{' '}
                      {datasetMatch.pathogenType} — <em>{datasetMatch.causalAgent}</em>
                    </p>
                    <p>
                      <strong>Affected Plant Parts:</strong>{' '}
                      {datasetMatch.affectedPlantParts}
                    </p>
                    <p>
                      <strong>Visual Symptoms:</strong>{' '}
                      {datasetMatch.visualSymptoms}
                    </p>
                    <p>
                      <strong>Severity Risk Level:</strong>{' '}
                      <span className="font-semibold text-[var(--color-forest-900)]">
                        {datasetMatch.severityRiskLevel}
                      </span>
                    </p>
                  </div>
                )}
                {lastResult?.differentialDiagnoses &&
                  lastResult.differentialDiagnoses.length > 0 && (
                    <div className="mt-3 border-t border-[var(--color-border)] pt-2">
                      <p className="text-xs font-semibold text-[var(--color-ink-subtle)]">
                        Differential / Secondary Possibilities:
                      </p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-[var(--color-ink-muted)]">
                        {lastResult.differentialDiagnoses.map((d, idx) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[var(--color-leaf-100)] bg-[var(--color-leaf-50)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                    3. Weather Trigger Correlation
                  </p>
                  {lastResult?.weatherSnapshot && (
                    <StatusBadge tone="info">
                      Live Weather:{' '}
                      {Math.round(lastResult.weatherSnapshot.temperatureC)}°C •{' '}
                      {Math.round(
                        lastResult.weatherSnapshot.relativeHumidityPct,
                      )}
                      % RH
                    </StatusBadge>
                  )}
                </div>
                {datasetMatch && (
                  <p className="mt-2 rounded-[var(--radius-md)] bg-white/80 p-2 text-xs font-semibold text-[var(--color-forest-900)]">
                    Dataset Trigger [{datasetMatch.recordId}]:{' '}
                    {datasetMatch.triggerWeatherConditions}
                  </p>
                )}
                <p className="mt-1.5 text-sm font-medium leading-6 text-[var(--color-ink)]">
                  {lastResult?.weatherProgressionRisk ?? whatToDoNext}
                </p>
                {datasetMatch && (
                  <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                    <strong>Watering Adjustment:</strong>{' '}
                    {datasetMatch.diseaseWateringAdjustment}
                  </p>
                )}
              </div>
            </div>

            {datasetMatch && (
              <div className="mt-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-forest-900)]">
                  4. Exact Treatment &amp; Dosage Plan from Karnataka Agronomy Dataset [{datasetMatch.recordId}]
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-leaf-100)] bg-[var(--color-leaf-50)] p-3 text-xs">
                    <p className="font-bold uppercase text-[var(--color-forest-900)]">
                      Organic &amp; Biological Solution
                    </p>
                    <p className="mt-1 leading-5 text-[var(--color-ink)]">
                      {datasetMatch.organicBioSolution}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
                    <p className="font-bold uppercase text-[var(--color-ink)]">
                      Chemical Solution &amp; Dosage (Safety-Gated)
                    </p>
                    <p className="mt-1 leading-5 text-[var(--color-ink)]">
                      {datasetMatch.chemicalSolutionDosage}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-[var(--color-ink-muted)]">
                      Safety Disclaimer: Confirm with an agronomist, wear PPE, and spray only in calm morning wind (&lt;15 km/h).
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
                    <p className="font-bold uppercase text-[var(--color-forest-900)]">
                      Preventive Measures
                    </p>
                    <p className="mt-1 leading-5 text-[var(--color-ink)]">
                      {datasetMatch.preventiveMeasures}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
                    <p className="font-bold uppercase text-[var(--color-forest-900)]">
                      Irrigation &amp; NPK Guidance
                    </p>
                    <p className="mt-1 leading-5 text-[var(--color-ink)]">
                      <strong>Irrigation:</strong> {datasetMatch.irrigationMethod} ({datasetMatch.waterRequirementMm} mm) • {datasetMatch.diseaseWateringAdjustment}
                    </p>
                    <p className="mt-1 leading-5 text-[var(--color-ink)]">
                      <strong>NPK Guidance:</strong> {datasetMatch.npkFertilizerGuidance}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {lastResult?.bilingualSummary && (
              <div className="mt-4 grid gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-subtle)]">
                      5. Farmer Summary (English)
                    </p>
                    <ListenButton
                      lang="en"
                      text={lastResult.bilingualSummary.en}
                    />
                  </div>
                  <p className="mt-1.5 text-sm leading-6 text-[var(--color-ink)]">
                    {lastResult.bilingualSummary.en}
                  </p>
                </div>
                <div className="border-t border-[var(--color-border)] pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                      ರೈತರಿಗೆ ಸಾರಾಂಶ (ಕನ್ನಡ / Kannada)
                    </p>
                    <ListenButton
                      lang="kn"
                      text={lastResult.bilingualSummary.kn}
                    />
                  </div>
                  <p className="mt-1.5 text-sm leading-6 text-[var(--color-ink)]">
                    {lastResult.bilingualSummary.kn}
                  </p>
                </div>
              </div>
            )}

            {lastResult?.prioritizedTreatmentSteps && (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                  <p className="text-xs font-bold uppercase text-[var(--color-forest-900)]">
                    1. Cultural &amp; Field Management
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-[var(--color-ink)]">
                    {lastResult.prioritizedTreatmentSteps.cultural.map(
                      (step, idx) => (
                        <li key={idx}>{step}</li>
                      ),
                    )}
                  </ul>
                </div>
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                  <p className="text-xs font-bold uppercase text-[var(--color-forest-900)]">
                    2. Biological &amp; Botanical IPM
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-[var(--color-ink)]">
                    {lastResult.prioritizedTreatmentSteps.biological.map(
                      (step, idx) => (
                        <li key={idx}>{step}</li>
                      ),
                    )}
                  </ul>
                </div>
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                  <p className="text-xs font-bold uppercase text-[var(--color-ink-subtle)]">
                    3. Safety-Gated Chemical
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-[var(--color-ink-muted)]">
                    {lastResult.prioritizedTreatmentSteps.chemicalSafetyGated.map(
                      (step, idx) => (
                        <li key={idx}>{step}</li>
                      ),
                    )}
                  </ul>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="mt-4">
                <ErrorState
                  title="Analysis Notice • ವಿಶ್ಲೇಷಣೆ ಸೂಚನೆ"
                  description={errorMsg}
                  onRetry={() => void handleRunAiAnalysis()}
                />
              </div>
            )}

            {/* Primary Farmer Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="lg"
                disabled={runningAi}
                onClick={() => void handleRunAiAnalysis()}
              >
                {runningAi
                  ? 'Analyzing Leaf Samples...'
                  : lastResult
                    ? 'Re-run AI Crop Analysis'
                    : 'Run AI Crop Analysis'}
              </Button>
              <Button
                variant="secondary"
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
                <Button variant="ghost" size="lg">
                  My Crop Plan
                </Button>
              </Link>
            </div>

            {/* More Details (Technical, Confidence, Comparison) */}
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
                          ? `${Math.round(lastResult.confidenceScore * 100)}%`
                          : 'Not scored'}
                      </p>
                      <p>Model version: {lastResult.modelVersion}</p>
                      <p>Checked at: {lastResult.analyzedAt}</p>
                    </div>
                  )}

                  <Alert tone="info" title="Safety Notice">
                    {lastResult?.uncertaintyNotice ??
                      'Chemical, dosage, or treatment instructions are never shown automatically and require expert review.'}
                  </Alert>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
