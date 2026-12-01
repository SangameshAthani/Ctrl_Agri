'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore, type ChangeEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import {
  getPhotoAngleGuide,
  PhotoAngleDiagram,
} from '@/components/ui/CropVisuals';
import { ListenButton } from '@/components/ui/ListenButton';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { StatusBadge, type BadgeTone } from '@/components/ui/StatusBadge';
import {
  calculateDaysAfterSowing,
  getTodayIsoDate,
} from '@/lib/agronomy/das';
import {
  evaluateImageMetadata,
  MAX_SCOUTING_SAMPLES,
  MIN_SCOUTING_SAMPLES,
  validateScoutingBatch,
  type SampleSlotStatus,
  type ScoutingSampleItem,
  type ScoutingVisitRecord,
} from '@/lib/agronomy/scouting';
import {
  clearOfflineScoutingDraft,
  enqueueVisitIdempotent,
  loadOfflineScoutingDraft,
  loadSyncQueue,
  saveOfflineScoutingDraft,
  saveSyncQueue,
} from '@/lib/offline/syncQueue';
import {
  createDemoId,
  createRealisticDemoWorkspace,
  saveDemoState,
} from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';

const SYMPTOM_CHIPS = [
  { id: 'healthy', label: 'Looks healthy', icon: '🌿' },
  { id: 'yellow', label: 'Yellow leaves', icon: '🍂' },
  { id: 'spots', label: 'Leaf spots', icon: '🔴' },
  { id: 'holes', label: 'Holes / insects', icon: '🐛' },
  { id: 'wilting', label: 'Wilting / dry', icon: '💧' },
] as const;

function createInitialSlots(): ScoutingSampleItem[] {
  return Array.from({ length: MAX_SCOUTING_SAMPLES }, (_, idx) => ({
    slot: idx + 1,
    status: 'empty',
  }));
}

function getSlotBadge(status: SampleSlotStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'ready':
      return { label: 'Ready', tone: 'success' };
    case 'low-quality':
      return { label: 'Low Quality', tone: 'warning' };
    case 'invalid':
      return { label: 'Invalid — Retake', tone: 'error' };
    case 'checking':
      return { label: 'Checking...', tone: 'info' };
    default:
      return { label: 'Empty', tone: 'neutral' };
  }
}

function readImageDimensions(
  file: File,
): Promise<{ width?: number; height?: number; previewUrl?: string; corrupt?: boolean }> {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/') || file.size === 0) {
      resolve({});
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        previewUrl: url,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ corrupt: true });
    };
    img.src = url;
  });
}

function subscribeOnline(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

export function ScoutingCaptureFlow() {
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => (typeof navigator === 'undefined' ? true : navigator.onLine),
    () => true,
  );

  const [initialDraft] = useState(() =>
    typeof window !== 'undefined' ? loadOfflineScoutingDraft() : null,
  );
  const [selectedCycleId, setSelectedCycleId] = useState(
    initialDraft?.cycleId ?? '',
  );
  const [visitDate, setVisitDate] = useState(initialDraft?.visitDate ?? '');
  const [visitNotes, setVisitNotes] = useState(initialDraft?.visitNotes ?? '');
  const [samples, setSamples] = useState<ScoutingSampleItem[]>(
    () => initialDraft?.samples ?? createInitialSlots(),
  );
  const [draftSavedMsg, setDraftSavedMsg] = useState<string | null>(
    initialDraft ? `Saved on this phone at ${initialDraft.savedAt}.` : null,
  );
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [showVisitDetails, setShowVisitDetails] = useState(false);
  const [queuedOffline, setQueuedOffline] = useState(false);
  const [phase, setPhase] = useState<'capture' | 'review' | 'saved' | 'cancelled'>('capture');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedVisit, setSavedVisit] = useState<ScoutingVisitRecord | null>(null);

  if (!snapshot.hydrated) {
    return <LoadingState label="Loading crop cycles for scouting..." />;
  }

  const cropCycles = state?.cropCycles ?? [];
  const activeCycle =
    cropCycles.find((c) => c.id === selectedCycleId) ?? cropCycles[0] ?? null;

  if (!state || !activeCycle) {
    return (
      <EmptyState
        title="No active crop cycle found"
        description="Add a farm and crop cycle first, or load demo data to try the 5–6 sample weekly scouting workflow."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/create-account">
              <Button variant="primary">Start Farmer Onboarding</Button>
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                const res = saveDemoState(createRealisticDemoWorkspace(true));
                if (res.ok) notifyDemoStoreChanged();
              }}
            >
              Load Demo Data
            </Button>
          </div>
        }
      />
    );
  }

  const effectiveVisitDate = visitDate || getTodayIsoDate();
  const batchCheck = validateScoutingBatch(samples);
  const dasCheck = calculateDaysAfterSowing(
    activeCycle.sowingDate,
    effectiveVisitDate,
  );

  async function handleFileChange(
    slotNumber: number,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setValidationError(null);
    setSamples((prev) =>
      prev.map((item) =>
        item.slot === slotNumber
          ? { ...item, status: 'checking', fileName: file.name }
          : item,
      ),
    );

    const dims = await readImageDimensions(file);

    if (dims.corrupt) {
      setSamples((prev) =>
        prev.map((item) =>
          item.slot === slotNumber
            ? {
                ...item,
                status: 'invalid',
                fileName: file.name,
                mimeType: file.type,
                fileSizeBytes: file.size,
                qualityNote:
                  'Could not decode this image file. Please retake or choose another photo.',
                previewUrl: undefined,
              }
            : item,
        ),
      );
      return;
    }

    const evaluated = evaluateImageMetadata({
      mimeType: file.type,
      fileSizeBytes: file.size,
      width: dims.width,
      height: dims.height,
    });

    setSamples((prev) =>
      prev.map((item) => {
        if (item.slot !== slotNumber) return item;
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        return {
          ...item,
          status: evaluated.status,
          fileName: file.name,
          mimeType: file.type,
          fileSizeBytes: file.size,
          width: dims.width,
          height: dims.height,
          qualityNote: evaluated.qualityNote,
          previewUrl: dims.previewUrl,
        };
      }),
    );
  }

  function handleRemoveSlot(slotNumber: number) {
    setValidationError(null);
    setSamples((prev) =>
      prev.map((item) => {
        if (item.slot !== slotNumber) return item;
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        return { slot: slotNumber, status: 'empty' };
      }),
    );
  }

  function handleUpdateSlotNote(
    slotNumber: number,
    field: 'fieldZone' | 'observationNote',
    value: string,
  ) {
    setSamples((prev) =>
      prev.map((item) =>
        item.slot === slotNumber ? { ...item, [field]: value } : item,
      ),
    );
  }

  function handleToggleSymptom(label: string) {
    setSelectedSymptoms((prev) =>
      prev.includes(label) ? prev.filter((s) => s !== label) : [...prev, label],
    );
  }

  function handleProceedToReview() {
    if (dasCheck.status !== 'valid') {
      setValidationError(dasCheck.message);
      return;
    }
    if (!batchCheck.canSubmit) {
      setValidationError(batchCheck.message);
      return;
    }
    setValidationError(null);
    setPhase('review');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleConfirmSave() {
    if (!state || !activeCycle) return;
    if (dasCheck.status !== 'valid' || !batchCheck.canSubmit) {
      setValidationError(batchCheck.message);
      setPhase('capture');
      return;
    }

    setSaveError(null);
    // Strip object URLs before persisting to localStorage
    const persistedSamples: ScoutingSampleItem[] = samples.map((s) => ({
      slot: s.slot,
      status: s.status,
      fileName: s.fileName,
      mimeType: s.mimeType,
      fileSizeBytes: s.fileSizeBytes,
      width: s.width,
      height: s.height,
      qualityNote: s.qualityNote,
      fieldZone: s.fieldZone?.trim() || undefined,
      observationNote: s.observationNote?.trim() || undefined,
    }));

    const combinedNotes = [
      ...selectedSymptoms,
      visitNotes.trim(),
    ]
      .filter(Boolean)
      .join(' • ');

    const newVisit: ScoutingVisitRecord = {
      id: createDemoId('visit'),
      cycleId: activeCycle.id,
      visitDate: effectiveVisitDate,
      visitNotes: combinedNotes || undefined,
      samples: persistedSamples,
      validSampleCount: batchCheck.validCount,
      analysisStatus: 'not-connected',
      createdAt: new Date().toISOString(),
    };

    if (!isOnline) {
      const nextQueue = enqueueVisitIdempotent(loadSyncQueue(), newVisit);
      const ok = saveSyncQueue(nextQueue);
      if (!ok) {
        setSaveError('Could not save offline sync queue in this browser.');
        return;
      }
      clearOfflineScoutingDraft();
      setQueuedOffline(true);
      setSavedVisit(newVisit);
      setPhase('saved');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    const res = saveDemoState({
      ...state,
      scoutingVisits: [newVisit, ...state.scoutingVisits],
    });

    if (!res.ok) {
      setSaveError(res.error);
      return;
    }

    clearOfflineScoutingDraft();
    notifyDemoStoreChanged();
    setQueuedOffline(false);
    setSavedVisit(newVisit);
    setPhase('saved');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleSaveDraft() {
    const ok = saveOfflineScoutingDraft({
      cycleId: activeCycle?.id ?? '',
      visitDate: effectiveVisitDate,
      visitNotes,
      samples,
      savedAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
    if (ok) {
      setDraftSavedMsg(
        'Draft saved locally in this browser. You can close and reopen the app anytime.',
      );
    } else {
      setSaveError('Could not save draft to browser storage.');
    }
  }

  function handleCancelVisit() {
    for (const s of samples) {
      if (s.previewUrl) URL.revokeObjectURL(s.previewUrl);
    }
    clearOfflineScoutingDraft();
    setSamples(createInitialSlots());
    setVisitNotes('');
    setDraftSavedMsg(null);
    setValidationError(null);
    setSaveError(null);
    setPhase('cancelled');
  }

  if (phase === 'cancelled') {
    return (
      <Card>
        <CardHeader
          title="Scouting Visit Cancelled"
          description="No incomplete samples or visit records were saved."
          action={<StatusBadge tone="neutral">Cancelled</StatusBadge>}
        />
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            variant="primary"
            onClick={() => {
              setPhase('capture');
            }}
          >
            Start New Visit
          </Button>
          <Link href="/dashboard">
            <Button variant="outline">Back to Dashboard</Button>
          </Link>
        </div>
      </Card>
    );
  }

  if (phase === 'saved' && savedVisit) {
    return (
      <Card>
        <CardHeader
          title={
            queuedOffline
              ? 'Visit Queued Offline (Ready to Sync)'
              : 'Scouting Visit Saved Locally (Demo)'
          }
          description={`Visit date: ${savedVisit.visitDate} • ${savedVisit.validSampleCount} valid samples recorded`}
          action={
            <StatusBadge tone={queuedOffline ? 'warning' : 'info'}>
              {queuedOffline ? 'Queued for Sync' : 'Analysis Not Connected'}
            </StatusBadge>
          }
        />
        <div className="mt-4 space-y-4">
          <Alert
            tone={queuedOffline ? 'warning' : 'info'}
            title={
              queuedOffline
                ? 'Saved Offline — Sync When Connected'
                : 'AI Analysis Not Connected'
            }
          >
            {queuedOffline
              ? 'Your visit is queued locally with a unique ID so syncing later will not create duplicates. Open Weekly Scouting to sync when back online.'
              : 'Your 5–6 plant/leaf samples are saved locally in this browser. Because AI analysis is not connected yet, no automated disease diagnosis or treatment advice was generated.'}
          </Alert>
          <div className="flex flex-wrap gap-3">
            <Link href="/scouting">
              <Button variant="primary">
                {queuedOffline ? 'View Sync Queue' : 'Back to Scouting'}
              </Button>
            </Link>
            <Link href="/crop-history">
              <Button variant="secondary">View Crop History</Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="outline">Back to Dashboard</Button>
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  if (phase === 'review') {
    return (
      <Card>
        <CardHeader
          title="Review Scouting Batch Before Submitting"
          description={`${activeCycle.crop.toUpperCase()} • Visit date: ${effectiveVisitDate}`}
          action={
            <StatusBadge tone="success">
              {batchCheck.validCount} Valid Samples
            </StatusBadge>
          }
        />
        <div className="mt-4 space-y-4">
          {saveError && <ErrorState description={saveError} />}
          <Alert tone="info" title="Analysis Status: Not Connected">
            Submitting saves your visit and sample metadata locally. No
            unvalidated disease diagnosis will be generated.
          </Alert>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-[var(--color-ink)]">
              Attached Samples ({batchCheck.validCount} of {MAX_SCOUTING_SAMPLES})
            </p>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {samples
                .filter((s) => s.status !== 'empty')
                .map((s) => {
                  const badge = getSlotBadge(s.status);
                  return (
                    <li
                      key={s.slot}
                      className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">
                          Sample {s.slot}: {s.fileName}
                        </span>
                        <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                      </div>
                      {s.fieldZone && (
                        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                          Zone: {s.fieldZone}
                        </p>
                      )}
                      {s.observationNote && (
                        <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                          Note: {s.observationNote}
                        </p>
                      )}
                    </li>
                  );
                })}
            </ul>
          </div>

          {visitNotes.trim() && (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 text-sm">
              <p className="font-semibold text-[var(--color-ink)]">Visit Notes</p>
              <p className="mt-1 text-[var(--color-ink-muted)]">{visitNotes}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setPhase('capture')}>
                Back to Edit Samples
              </Button>
              <Button variant="ghost" onClick={handleCancelVisit}>
                Cancel Visit
              </Button>
            </div>
            <Button variant="primary" size="lg" onClick={handleConfirmSave}>
              Submit Crop Check
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  const progressPercent = Math.min(
    100,
    Math.round((batchCheck.validCount / MIN_SCOUTING_SAMPLES) * 100),
  );
  const nextSlot =
    samples.find((s) => s.status === 'empty' || s.status === 'invalid') ??
    samples[samples.length - 1];
  const nextGuide = getPhotoAngleGuide(nextSlot?.slot ?? 1);

  return (
    <div className="space-y-6">
      {/* Progress & Single Short Instruction */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
              {batchCheck.validCount} of {MIN_SCOUTING_SAMPLES} photos
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-[var(--color-ink)]">
              {batchCheck.canSubmit
                ? 'Ready to review and save'
                : `Next: ${nextGuide.title}`}
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              {batchCheck.canSubmit
                ? 'You can add 1 extra photo or tap Next below.'
                : nextGuide.hint}
            </p>
          </div>
          <ListenButton
            lang={state.profile?.preferredLanguage}
            text={
              batchCheck.canSubmit
                ? `${batchCheck.validCount} of ${MIN_SCOUTING_SAMPLES} photos added. Ready to review and save.`
                : `${batchCheck.validCount} of ${MIN_SCOUTING_SAMPLES} photos added. ${nextGuide.title}. ${nextGuide.hint}`
            }
          />
        </div>
        <div
          className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[var(--color-surface-subtle)]"
          role="progressbar"
          aria-valuenow={batchCheck.validCount}
          aria-valuemin={0}
          aria-valuemax={MIN_SCOUTING_SAMPLES}
          aria-label="Photo progress"
        >
          <div
            className="h-full rounded-full bg-[var(--color-forest-900)] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </Card>

      {draftSavedMsg && (
        <Alert tone="success" title="Saved on this phone">
          {draftSavedMsg}
        </Alert>
      )}

      {!isOnline && (
        <Alert tone="warning" title="Offline — Waiting to upload">
          You are offline. Photos are saved on this phone and will wait to
          upload when internet returns.
        </Alert>
      )}

      {/* Guided Photo Slots */}
      <Card>
        <CardHeader
          title="Leaf Photos"
          description="Tap Take Photo or Upload on each card."
          action={
            <StatusBadge tone={batchCheck.canSubmit ? 'success' : 'warning'}>
              {batchCheck.validCount} of {MIN_SCOUTING_SAMPLES} photos
            </StatusBadge>
          }
        />

        {validationError && (
          <div className="mt-4">
            <Alert tone="error" title="Cannot Review Yet">
              {validationError}
            </Alert>
          </div>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {samples.map((sample) => {
            const badge = getSlotBadge(sample.status);
            const guide = getPhotoAngleGuide(sample.slot);
            const cameraInputId = `sample-camera-${sample.slot}`;
            const uploadInputId = `sample-upload-${sample.slot}`;
            return (
              <div
                key={sample.slot}
                className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-[var(--color-ink)]">
                      {guide.title}
                    </span>
                    <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                    {guide.hint}
                  </p>

                  {sample.previewUrl ? (
                    <div className="mt-3 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={sample.previewUrl}
                        alt={`${guide.title} preview`}
                        className="h-40 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="mt-3 flex h-32 flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border-2 border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-center">
                      <PhotoAngleDiagram slot={sample.slot} className="h-14 w-14" />
                      <span className="text-xs font-medium text-[var(--color-ink-subtle)]">
                        {sample.status === 'invalid'
                          ? 'Invalid file — please retake'
                          : 'Example angle — tap below to add'}
                      </span>
                    </div>
                  )}

                  {sample.fileName && (
                    <p className="mt-2 truncate text-xs font-medium text-[var(--color-ink)]">
                      {sample.fileName}
                    </p>
                  )}
                  {sample.qualityNote && (
                    <p className="mt-1 text-xs leading-5 text-[var(--color-ink-muted)]">
                      {sample.qualityNote}
                    </p>
                  )}

                  {sample.status !== 'empty' && (
                    <div className="mt-3 space-y-2">
                      <Input
                        label="Field Zone (Optional)"
                        placeholder="e.g., North Edge"
                        value={sample.fieldZone ?? ''}
                        onChange={(e) =>
                          handleUpdateSlotNote(
                            sample.slot,
                            'fieldZone',
                            e.target.value,
                          )
                        }
                      />
                      <Input
                        label="Note (Optional)"
                        placeholder="e.g., Yellowing lower leaf"
                        value={sample.observationNote ?? ''}
                        onChange={(e) =>
                          handleUpdateSlotNote(
                            sample.slot,
                            'observationNote',
                            e.target.value,
                          )
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <label
                      htmlFor={cameraInputId}
                      className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-forest-900)] px-3 py-2 text-sm font-semibold text-white hover:bg-[var(--color-forest-800)]"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="h-4 w-4 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
                        <circle cx="12" cy="13" r="3.5" />
                      </svg>
                      <span>{sample.status === 'empty' ? 'Camera' : 'Retake'}</span>
                    </label>
                    <input
                      id={cameraInputId}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={(e) => handleFileChange(sample.slot, e)}
                    />

                    <label
                      htmlFor={uploadInputId}
                      className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] hover:bg-[var(--color-leaf-50)]"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="h-4 w-4 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="17 8 12 3 7 8" />
                        <line x1="12" y1="3" x2="12" y2="15" />
                      </svg>
                      <span>{sample.status === 'empty' ? 'Upload' : 'Replace'}</span>
                    </label>
                    <input
                      id={uploadInputId}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => handleFileChange(sample.slot, e)}
                    />
                  </div>

                  {sample.status !== 'empty' && (
                    <Button
                      variant="outline"
                      fullWidth
                      onClick={() => handleRemoveSlot(sample.slot)}
                    >
                      Remove Photo
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Large Visual Symptom Chips */}
      <Card>
        <CardHeader
          title="What do you see? (Optional)"
          description="Tap any signs you noticed on your plants."
        />
        <div className="mt-4 flex flex-wrap gap-2.5">
          {SYMPTOM_CHIPS.map((chip) => {
            const selected = selectedSymptoms.includes(chip.label);
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={selected}
                onClick={() => handleToggleSymptom(chip.label)}
                className={`inline-flex min-h-12 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                  selected
                    ? 'border-[var(--color-forest-900)] bg-[var(--color-forest-900)] text-white'
                    : 'border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-leaf-50)]'
                }`}
              >
                <span aria-hidden="true">{chip.icon}</span>
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 border-t border-[var(--color-border)] pt-3">
          <button
            type="button"
            aria-expanded={showVisitDetails}
            onClick={() => setShowVisitDetails((prev) => !prev)}
            className="inline-flex min-h-12 items-center text-sm font-semibold text-[var(--color-forest-700)] hover:underline"
          >
            {showVisitDetails
              ? 'Hide crop & date details'
              : `More details (${activeCycle.crop} • ${effectiveVisitDate})`}
          </button>

          {showVisitDetails && (
            <div className="mt-3 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Active Crop Cycle *"
                  value={activeCycle.id}
                  onChange={(e) => setSelectedCycleId(e.target.value)}
                  options={cropCycles.map((c) => ({
                    value: c.id,
                    label: `${c.crop.charAt(0).toUpperCase() + c.crop.slice(1)}${c.variety ? ` (${c.variety})` : ''} — Sown ${c.sowingDate}`,
                  }))}
                />
                <Input
                  label="Scouting Visit Date *"
                  type="date"
                  value={effectiveVisitDate}
                  onChange={(e) => {
                    setVisitDate(e.target.value);
                    setValidationError(null);
                  }}
                  error={
                    dasCheck.status !== 'valid' ? dasCheck.message : undefined
                  }
                  hint={
                    dasCheck.status === 'valid'
                      ? `Crop age on this date: ${dasCheck.das} DAS`
                      : undefined
                  }
                />
              </div>
              <Input
                label="Other Notes (Optional)"
                placeholder="e.g., Checked after morning irrigation"
                value={visitNotes}
                onChange={(e) => setVisitNotes(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleCancelVisit}>
              Cancel
            </Button>
            <Button variant="secondary" onClick={handleSaveDraft}>
              Save on Phone
            </Button>
          </div>
          <Button
            variant="primary"
            size="lg"
            onClick={handleProceedToReview}
          >
            Next: Review ({batchCheck.validCount} of {MIN_SCOUTING_SAMPLES})
          </Button>
        </div>
      </Card>
    </div>
  );
}
