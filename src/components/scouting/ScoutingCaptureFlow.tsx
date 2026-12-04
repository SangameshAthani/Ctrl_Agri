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
import { ErrorState, LoadingState } from '@/components/ui/States';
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
import type { AnalysisResponse } from '@/lib/schemas/aiAnalysis';
import {
  createDemoId,
  createEmptyWorkspace,
  saveDemoState,
  type WeeklyScoutingReportSummary,
} from '@/lib/storage/demoStore';
import type { MicrosoftSpeciesIdentificationResult } from '@/lib/ml/speciesTypes';
import type { PlantNetIdentificationResult } from '@/lib/plantnet/plantnetTypes';
import PlantNetFieldTestSection from '@/components/scouting/PlantNetFieldTestSection';
import {
  clearPendingPublicScan,
  loadPendingPublicScan,
} from '@/lib/storage/publicScanSession';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';
import { CROP_CATALOG, type SupportedCrop } from '@/types/crop';

const SYMPTOM_CHIPS = [
  { id: 'healthy', label: 'Looks healthy', icon: '🌿' },
  { id: 'yellow', label: 'Yellow leaves', icon: '🍂' },
  { id: 'spots', label: 'Leaf spots / blight', icon: '🔴' },
  { id: 'curl', label: 'Leaf curl / mosaic', icon: '🌀' },
  { id: 'holes', label: 'Holes / insects', icon: '🐛' },
  { id: 'wilting', label: 'Wilting / rot', icon: '💧' },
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

function readImageDimensionsAndBase64(file: File): Promise<{
  width?: number;
  height?: number;
  previewUrl?: string;
  imageBase64?: string;
  corrupt?: boolean;
}> {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/') || file.size === 0) {
      resolve({});
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      let imageBase64: string | undefined;
      try {
        const maxDim = 768;
        const scale = Math.min(
          1,
          maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
        );
        const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
        const targetH = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, targetW, targetH);
          imageBase64 = canvas.toDataURL('image/jpeg', 0.78);
        }
      } catch {
        imageBase64 = undefined;
      }

      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        previewUrl: url,
        imageBase64,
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

  const [initialPendingScan] = useState(() =>
    typeof window !== 'undefined' ? loadPendingPublicScan() : null,
  );
  const [initialDraft] = useState(() =>
    typeof window !== 'undefined' ? loadOfflineScoutingDraft() : null,
  );
  const [selectedCycleId, setSelectedCycleId] = useState(
    initialDraft?.cycleId ?? '',
  );
  // Pre-populate from pending public scan if available, otherwise default to 'auto'
  const [plantDetectionMode, setPlantDetectionMode] = useState<'auto' | SupportedCrop>(
    () => initialPendingScan?.result.matchedCropId ?? 'auto',
  );
  const [visitDate, setVisitDate] = useState(initialDraft?.visitDate ?? '');
  const [visitNotes, setVisitNotes] = useState(
    () =>
      initialDraft?.visitNotes ??
      (initialPendingScan
        ? `Quick Overview Scan: ${initialPendingScan.result.commonName} (${initialPendingScan.result.botanicalName})`
        : ''),
  );
  const [samples, setSamples] = useState<ScoutingSampleItem[]>(() => {
    if (initialPendingScan) {
      const slots = createInitialSlots();
      slots[0] = {
        slot: 1,
        status: 'ready',
        fileName: initialPendingScan.fileName,
        mimeType: initialPendingScan.mimeType,
        fileSizeBytes: initialPendingScan.fileSizeBytes,
        width: initialPendingScan.width,
        height: initialPendingScan.height,
        previewUrl: initialPendingScan.imageBase64,
        imageBase64: initialPendingScan.imageBase64,
        observationNote: `Identified on Overview: ${initialPendingScan.result.commonName} (${initialPendingScan.result.botanicalName})`,
      };
      return slots;
    }
    return initialDraft?.samples ?? createInitialSlots();
  });
  const [draftSavedMsg, setDraftSavedMsg] = useState<string | null>(() => {
    if (initialPendingScan) {
      return `Loaded your pre-scanned ${initialPendingScan.result.commonName} photo from the Overview page — ready for full disease & health analysis without re-uploading.`;
    }
    return initialDraft ? `Saved on this phone at ${initialDraft.savedAt}.` : null;
  });
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [showVisitDetails, setShowVisitDetails] = useState(false);
  const [queuedOffline, setQueuedOffline] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [phase, setPhase] = useState<
    'capture' | 'review' | 'saved' | 'cancelled'
  >(() => (initialPendingScan ? 'review' : 'capture'));
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedVisit, setSavedVisit] = useState<ScoutingVisitRecord | null>(
    null,
  );
  const [msSpeciesResult, setMsSpeciesResult] =
    useState<MicrosoftSpeciesIdentificationResult | null>(() => {
      if (!initialPendingScan?.result) return null;
      const r = initialPendingScan.result;
      return {
        ok: true,
        identified: Boolean(r.identified ?? r.isPlant),
        isPlant: r.isPlant,
        statusMessage:
          r.statusMessage ??
          (r.isPlant
            ? `Identified ${r.commonName} (${r.scientificName || r.botanicalName})`
            : 'Unable to identify this plant confidently. Please upload a clearer photograph.'),
        modelStatus:
          (r.modelStatus as MicrosoftSpeciesIdentificationResult['modelStatus']) ??
          (r.isPlant ? 'identified-supported-crop' : 'low-confidence'),
        scientificName: r.scientificName || r.botanicalName,
        commonName: r.commonName,
        kannadaName: r.kannadaName,
        confidence: r.confidenceScore,
        confidencePct:
          r.confidencePct ?? Number((r.confidenceScore * 100).toFixed(2)),
        classIndex: r.classIndex ?? null,
        topAlternatives: r.topAlternatives ?? [],
        shortPlantInfo: r.shortPlantInfo ?? '',
        isSupportedByCtrlAgri: Boolean(
          r.isSupportedByCtrlAgri ?? r.matchedCropId
        ),
        matchedCropId: r.matchedCropId,
        matchType: r.matchType ?? 'exact-species',
        cropMaintenanceInfo: r.cropMaintenanceInfo ?? null,
        diseaseDetectionNotice:
          r.diseaseDetectionNotice ??
          'Species identification is NOT disease detection. Use the separate Crop Health & Disease scan to inspect leaf symptoms.',
        modelInfo: r.modelInfo ?? {
          name: 'Microsoft AI for Earth Species Classification',
          version: 'species_classification.2019.12.00',
          architecture: 'EnsembleAverage (InceptionV4 + SE-ResNeXt101)',
          inferenceLatencyMs: 0,
          repositoryUrl: 'https://github.com/microsoft/SpeciesClassification',
          license: 'MIT License',
        },
        analyzedAt: r.analyzedAt,
      };
    });
  const [isIdentifyingSpecies, setIsIdentifyingSpecies] = useState(false);
  const [speciesIdentifyError, setSpeciesIdentifyError] = useState<
    string | null
  >(null);

  if (!snapshot.hydrated) {
    return <LoadingState label="Loading AI Plant & Leaf Scanner..." />;
  }

  const workspaceState = state ?? createEmptyWorkspace();
  const cropCycles = workspaceState.cropCycles ?? [];
  const activeCycle =
    cropCycles.find((c) => c.id === selectedCycleId) ?? cropCycles[0] ?? null;

  const effectiveVisitDate = visitDate || getTodayIsoDate();
  const batchCheck = validateScoutingBatch(samples);
  const validAttachedSamples = samples.filter(
    (s) => s.status === 'ready' || s.status === 'low-quality',
  );
  const hasInvalidSample = samples.some((s) => s.status === 'invalid');
  const canInstantScan = validAttachedSamples.length >= 1 && !hasInvalidSample;

  const dasCheck = activeCycle
    ? calculateDaysAfterSowing(activeCycle.sowingDate, effectiveVisitDate)
    : { status: 'valid' as const, das: 35, message: '' };

  async function handleRunMicrosoftSpeciesIdentify() {
    const primarySample =
      validAttachedSamples.find((s) => Boolean(s.imageBase64)) ??
      validAttachedSamples[0];
    if (!primarySample?.imageBase64) {
      setSpeciesIdentifyError(
        'Please attach at least one clear plant or leaf photograph first.'
      );
      return;
    }

    setSpeciesIdentifyError(null);
    setIsIdentifyingSpecies(true);

    try {
      const res = await fetch('/api/v1/plantnet/identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: primarySample.imageBase64,
          organ: 'auto',
        }),
      });
      const json = (await res.json()) as PlantNetIdentificationResult & {
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setSpeciesIdentifyError(
          json.error ??
            'Pl@ntNet identification service is temporarily unavailable. Please retry.'
        );
        return;
      }

      const mappedResult: MicrosoftSpeciesIdentificationResult = {
        ok: true,
        identified: json.identified,
        isPlant: json.identified,
        statusMessage: json.message,
        modelStatus: json.identified
          ? json.isSupportedByCtrlAgri
            ? 'identified-supported-crop'
            : 'identified-botanical-species'
          : 'low-confidence',
        commonName: json.commonName,
        scientificName: json.scientificName,
        kannadaName: json.cropMaintenanceInfo?.kannadaName ?? '',
        confidence: json.score,
        confidencePct: json.confidencePct,
        classIndex: null,
        topAlternatives: (json.matches ?? []).map((m, idx) => ({
          rank: idx + 1,
          classIndex: idx,
          commonName: m.commonName,
          scientificName: m.scientificNameWithoutAuthor,
          confidence: m.score,
          confidencePct: m.confidencePct,
          matchedCropId: m.matchedCropId,
        })),
        isSupportedByCtrlAgri: json.isSupportedByCtrlAgri,
        matchedCropId: json.matchedCropId,
        matchType: json.matchedCropId
          ? 'exact-species'
          : json.identified
          ? 'unsupported-plant'
          : 'unidentified',
        shortPlantInfo:
          json.shortDescription ||
          `${json.commonName} (${json.scientificName}) • Family: ${json.family}`,
        cropMaintenanceInfo: json.cropMaintenanceInfo,
        diseaseDetectionNotice: json.identified
          ? `Botanical Family: ${json.family} • Genus: ${json.genus} • Pl@ntNet response time: ${json.responseTimeMs} ms`
          : json.message,
        modelInfo: {
          name: 'Pl@ntNet Botanical API',
          version: 'v2/identify/all',
          architecture: 'Pl@ntNet Visual Flora Taxonomy Engine',
          inferenceLatencyMs: json.responseTimeMs,
          repositoryUrl: 'https://my.plantnet.org/',
          license: 'Pl@ntNet API',
        },
        analyzedAt: json.analyzedAt,
      };

      setMsSpeciesResult(mappedResult);
      if (json.identified && json.matchedCropId) {
        setPlantDetectionMode(json.matchedCropId);
      }
    } catch {
      setSpeciesIdentifyError(
        'Could not connect to Pl@ntNet identification service. Your uploaded image is preserved — please retry.'
      );
    } finally {
      setIsIdentifyingSpecies(false);
    }
  }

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

    const dims = await readImageDimensionsAndBase64(file);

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
                imageBase64: undefined,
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
          imageBase64: dims.imageBase64,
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
    if (!canInstantScan) {
      setValidationError(
        hasInvalidSample
          ? 'Please remove or retake invalid photo slots before scanning.'
          : 'Please attach at least 1 clear leaf or plant photo to run AI Plant Detection & Diagnosis.',
      );
      return;
    }
    setValidationError(null);
    setPhase('review');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async function handleConfirmSave() {
    if (isAnalyzing) return;
    if (dasCheck.status !== 'valid' || !canInstantScan) {
      setValidationError(
        'Please attach at least 1 valid leaf photo before analyzing.',
      );
      setPhase('capture');
      return;
    }

    setSaveError(null);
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

    const combinedNotes = [...selectedSymptoms, visitNotes.trim()]
      .filter(Boolean)
      .join(' • ');

    const effectiveCycleId = activeCycle?.id ?? 'standalone-plant-scan';

    if (!isOnline) {
      const offlineVisit: ScoutingVisitRecord = {
        id: createDemoId('visit'),
        cycleId: effectiveCycleId,
        visitDate: effectiveVisitDate,
        visitNotes: combinedNotes || undefined,
        samples: persistedSamples,
        validSampleCount: validAttachedSamples.length,
        analysisStatus: 'not-connected',
        createdAt: new Date().toISOString(),
      };
      const nextQueue = enqueueVisitIdempotent(loadSyncQueue(), offlineVisit);
      const ok = saveSyncQueue(nextQueue);
      if (!ok) {
        setSaveError('Could not save offline sync queue in this browser.');
        return;
      }
      clearOfflineScoutingDraft();
      setQueuedOffline(true);
      setSavedVisit(offlineVisit);
      setPhase('saved');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    // Run real server-side AI crop & leaf analysis via /api/analysis
    setIsAnalyzing(true);
    let analysisResult: AnalysisResponse | undefined;
    const primarySample = validAttachedSamples[0] ?? samples[0];

    try {
      const response = await fetch('/api/analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crop: plantDetectionMode,
          das: dasCheck.status === 'valid' ? dasCheck.das : undefined,
          sampleSlot: primarySample?.slot ?? 1,
          fileName: primarySample?.fileName ?? 'leaf-sample-1.jpg',
          mimeType: primarySample?.mimeType ?? 'image/jpeg',
          width: primarySample?.width,
          height: primarySample?.height,
          imageBase64: primarySample?.imageBase64,
          sampleImages: validAttachedSamples.map((s) => ({
            slot: s.slot,
            fileName: s.fileName ?? `sample-${s.slot}.jpg`,
            mimeType: s.mimeType ?? 'image/jpeg',
            width: s.width,
            height: s.height,
            imageBase64: s.imageBase64,
            fieldZone: s.fieldZone?.trim() || undefined,
            observationNote: s.observationNote?.trim() || undefined,
          })),
          symptoms: selectedSymptoms.length > 0 ? selectedSymptoms : undefined,
          notes: combinedNotes || undefined,
          district: workspaceState.profile?.district?.trim() || 'Karnataka',
          state: workspaceState.profile?.state?.trim() || 'Karnataka',
          latitude: workspaceState.profile?.coordinates?.latitude,
          longitude: workspaceState.profile?.coordinates?.longitude,
        }),
      });
      if (response.ok) {
        analysisResult = (await response.json()) as AnalysisResponse;
      }
    } catch {
      analysisResult = undefined;
    } finally {
      setIsAnalyzing(false);
      clearPendingPublicScan();
    }

    const detectedCropLabel =
      analysisResult?.detectedPlant?.cropName ??
      (plantDetectionMode === 'auto'
        ? activeCycle?.crop ?? 'Plant Sample'
        : plantDetectionMode);

    const newVisit: ScoutingVisitRecord = {
      id: createDemoId('visit'),
      cycleId: effectiveCycleId,
      visitDate: effectiveVisitDate,
      visitNotes: combinedNotes || undefined,
      samples: persistedSamples,
      validSampleCount: validAttachedSamples.length,
      analysisStatus: analysisResult ? 'ai-analyzed' : 'not-connected',
      modelVersion: analysisResult?.modelVersion,
      analyzedAt: analysisResult?.analyzedAt,
      lastAnalysis: analysisResult,
      observedHealthScore: analysisResult?.observedHealthScore,
      expertReviewRequested:
        analysisResult?.recommendedAction === 'request-expert-review',
      createdAt: new Date().toISOString(),
    };

    const newReportSummary: WeeklyScoutingReportSummary = {
      id: createDemoId('report'),
      cycleId: effectiveCycleId,
      visitDate: effectiveVisitDate,
      samplesCount: validAttachedSamples.length,
      summary:
        analysisResult?.primaryDiagnosis ??
        analysisResult?.predictedObservation ??
        `${validAttachedSamples.length} leaf sample(s) analyzed for ${detectedCropLabel}.`,
      trendLabel:
        workspaceState.scoutingVisits.filter(
          (v) => v.cycleId === effectiveCycleId,
        ).length === 0
          ? 'First Visit'
          : analysisResult?.severityLevel === 'moderate' ||
              analysisResult?.severityLevel === 'severe'
            ? 'Watch Closely'
            : 'Stable',
      isDemoData: false,
    };

    const res = saveDemoState({
      ...workspaceState,
      scoutingVisits: [newVisit, ...workspaceState.scoutingVisits],
      weeklyReports: [newReportSummary, ...workspaceState.weeklyReports],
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
    const strippedSamples = samples.map((s) => ({
      ...s,
      previewUrl: undefined,
      imageBase64: undefined,
    }));
    const ok = saveOfflineScoutingDraft({
      cycleId: activeCycle?.id ?? '',
      visitDate: effectiveVisitDate,
      visitNotes,
      samples: strippedSamples,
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
            Start New Scan
          </Button>
          <Link href="/dashboard">
            <Button variant="outline">Back to Dashboard</Button>
          </Link>
        </div>
      </Card>
    );
  }

  if (phase === 'saved' && savedVisit) {
    const analysis = savedVisit.lastAnalysis;
    const isLiveVision = analysis?.dataSource === 'live-gemini-vision';
    const detectedPlant = analysis?.detectedPlant;
    const datasetMatch = analysis?.datasetMatch;

    return (
      <Card>
        <CardHeader
          title={
            queuedOffline
              ? 'Visit Queued Offline (Ready to Sync)'
              : analysis
                ? 'Original Plant Identified & Karnataka Dataset Diagnosis Complete'
                : 'Scouting Visit Saved'
          }
          description={`Visit date: ${savedVisit.visitDate} • ${savedVisit.validSampleCount} leaf sample(s) analyzed`}
          action={
            <StatusBadge
              tone={
                queuedOffline
                  ? 'warning'
                  : analysis
                    ? 'success'
                    : 'info'
              }
            >
              {queuedOffline
                ? 'Offline Cached (Queued)'
                : isLiveVision
                  ? 'Live Gemini Vision + Karnataka KB'
                  : analysis
                    ? 'Karnataka Agronomy Engine'
                    : 'Offline Cached'}
            </StatusBadge>
          }
        />
        <div className="mt-4 space-y-4">
          {queuedOffline ? (
            <Alert tone="warning" title="Saved Offline — Sync When Connected">
              Your visit is queued locally with a unique ID so syncing later
              will not create duplicates. Open Weekly Scouting to sync when back
              online.
            </Alert>
          ) : analysis ? (
            <div className="space-y-4">
              {/* 1. Detected Plant Species & Karnataka Dataset Match Header */}
              {detectedPlant && (
                <div className="rounded-[var(--radius-lg)] border-2 border-[var(--color-forest-700)] bg-[var(--color-leaf-50)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-forest-900)]">
                        1. Detected Original Plant / Crop Species
                      </p>
                      <h3 className="mt-1 text-xl font-bold text-[var(--color-ink)]">
                        {detectedPlant.cropName}{' '}
                        <span className="text-sm font-semibold text-[var(--color-forest-800)]">
                          ({detectedPlant.cropCategory})
                        </span>
                      </h3>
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
                          Dataset Record: {datasetMatch.recordId}
                        </StatusBadge>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 grid gap-2 text-xs text-[var(--color-ink-muted)] sm:grid-cols-3">
                    <p>
                      <strong className="text-[var(--color-ink)]">Karnataka Growing Regions:</strong>{' '}
                      {detectedPlant.karnatakaRegions}
                    </p>
                    <p>
                      <strong className="text-[var(--color-ink)]">Season:</strong>{' '}
                      {detectedPlant.season}
                    </p>
                    {detectedPlant.optimalSoilPh && (
                      <p>
                        <strong className="text-[var(--color-ink)]">Optimal Soil pH &amp; Temp:</strong>{' '}
                        pH {detectedPlant.optimalSoilPh} • {detectedPlant.optimalTempC}°C ({detectedPlant.optimalHumidityPct} RH)
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 2. Health Status & Exact Disease Match + 3. Weather Trigger Correlation */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-subtle)]">
                      2. Health Status &amp; Exact Dataset Disease Match
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.severityLevel && (
                        <StatusBadge
                          tone={
                            analysis.severityLevel === 'none'
                              ? 'success'
                              : analysis.severityLevel === 'mild'
                                ? 'info'
                                : 'warning'
                          }
                        >
                          Severity: {analysis.severityLevel}
                        </StatusBadge>
                      )}
                      {analysis.confidenceScore != null && (
                        <StatusBadge tone="neutral">
                          {Math.round(analysis.confidenceScore * 100)}%
                          confidence
                        </StatusBadge>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 text-base font-bold leading-6 text-[var(--color-ink)]">
                    {analysis.primaryDiagnosis ??
                      analysis.predictedObservation ??
                      'No critical leaf lesions detected.'}
                  </p>
                  {datasetMatch && (
                    <div className="mt-2 space-y-1 rounded-[var(--radius-md)] bg-[var(--color-surface)] p-2.5 text-xs">
                      <p>
                        <strong>Pathogen &amp; Causal Agent:</strong>{' '}
                        {datasetMatch.pathogenType} — <em>{datasetMatch.causalAgent}</em>
                      </p>
                      <p>
                        <strong>Affected Plant Parts:</strong>{' '}
                        {datasetMatch.affectedPlantParts}
                      </p>
                      <p>
                        <strong>Dataset Visual Symptoms:</strong>{' '}
                        {datasetMatch.visualSymptoms}
                      </p>
                      <p>
                        <strong>Dataset Risk Level:</strong>{' '}
                        <span className="font-bold text-[var(--color-forest-900)]">
                          {datasetMatch.severityRiskLevel}
                        </span>
                      </p>
                    </div>
                  )}
                  {typeof analysis.observedHealthScore === 'number' && (
                    <p className="mt-2 text-xs font-semibold text-[var(--color-forest-900)]">
                      Observed Health Score: {analysis.observedHealthScore} /
                      100
                    </p>
                  )}
                </div>

                <div className="rounded-[var(--radius-lg)] border border-[var(--color-leaf-100)] bg-[var(--color-leaf-50)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                      3. Weather Trigger Correlation
                    </p>
                    {analysis.weatherSnapshot && (
                      <StatusBadge tone="info">
                        Live: {Math.round(analysis.weatherSnapshot.temperatureC)}°C •{' '}
                        {Math.round(
                          analysis.weatherSnapshot.relativeHumidityPct,
                        )}
                        % RH
                      </StatusBadge>
                    )}
                  </div>
                  {datasetMatch && (
                    <p className="mt-2 rounded-[var(--radius-md)] bg-white/80 p-2 text-xs font-semibold text-[var(--color-forest-900)]">
                      Dataset Trigger Condition [{datasetMatch.recordId}]:{' '}
                      {datasetMatch.triggerWeatherConditions}
                    </p>
                  )}
                  <p className="mt-2 text-sm font-medium leading-6 text-[var(--color-ink)]">
                    {analysis.weatherProgressionRisk ??
                      'Continue monitoring local humidity and leaf wetness windows.'}
                  </p>
                  {datasetMatch && (
                    <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                      <strong>Disease Watering Adjustment:</strong>{' '}
                      {datasetMatch.diseaseWateringAdjustment}
                    </p>
                  )}
                </div>
              </div>

              {/* 4. Exact Treatment & Dosage Plan from Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv */}
              {datasetMatch && (
                <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-forest-900)]">
                      4. Karnataka Dataset Treatment &amp; Dosage Plan ({datasetMatch.cropName} — {datasetMatch.diseaseName})
                    </p>
                    <StatusBadge tone="info">
                      Record {datasetMatch.recordId}
                    </StatusBadge>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-leaf-100)] bg-[var(--color-leaf-50)] p-3 text-xs">
                      <p className="font-bold uppercase text-[var(--color-forest-900)]">
                        Organic &amp; Bio-Solution (Recommended First)
                      </p>
                      <p className="mt-1 leading-5 text-[var(--color-ink)]">
                        {datasetMatch.organicBioSolution}
                      </p>
                    </div>
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
                      <p className="font-bold uppercase text-[var(--color-ink)]">
                        Chemical Solution &amp; Exact Dosage (Safety-Gated)
                      </p>
                      <p className="mt-1 leading-5 text-[var(--color-ink)]">
                        {datasetMatch.chemicalSolutionDosage}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold text-[var(--color-ink-muted)]">
                        Safety Disclaimer: Verify with local Raitha Samparka Kendra / agronomist, wear gloves &amp; mask (PPE), and avoid spraying when wind &gt; 15 km/h.
                      </p>
                    </div>
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
                      <p className="font-bold uppercase text-[var(--color-forest-900)]">
                        Preventive Measures &amp; Sanitation
                      </p>
                      <p className="mt-1 leading-5 text-[var(--color-ink)]">
                        {datasetMatch.preventiveMeasures}
                      </p>
                    </div>
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
                      <p className="font-bold uppercase text-[var(--color-forest-900)]">
                        Irrigation &amp; NPK Guidance During Disease
                      </p>
                      <p className="mt-1 leading-5 text-[var(--color-ink)]">
                        <strong>Watering Rule:</strong> {datasetMatch.diseaseWateringAdjustment} ({datasetMatch.irrigationMethod}, {datasetMatch.waterRequirementMm} mm).
                      </p>
                      <p className="mt-1 leading-5 text-[var(--color-ink)]">
                        <strong>NPK Note:</strong> {datasetMatch.npkFertilizerGuidance}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. Bilingual Summary (English + Kannada) */}
              {analysis.bilingualSummary && (
                <div className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-subtle)]">
                        5. Farmer Summary (English)
                      </p>
                      <ListenButton
                        lang="en"
                        text={analysis.bilingualSummary.en}
                      />
                    </div>
                    <p className="mt-1.5 text-sm leading-6 text-[var(--color-ink)]">
                      {analysis.bilingualSummary.en}
                    </p>
                  </div>
                  <div className="border-t border-[var(--color-border)] pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                        ರೈತರಿಗೆ ಸಾರಾಂಶ (ಕನ್ನಡ / Kannada)
                      </p>
                      <ListenButton
                        lang="kn"
                        text={analysis.bilingualSummary.kn}
                      />
                    </div>
                    <p className="mt-1.5 text-sm leading-6 text-[var(--color-ink)]">
                      {analysis.bilingualSummary.kn}
                    </p>
                  </div>
                </div>
              )}

              {analysis.prioritizedTreatmentSteps ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                    <p className="text-xs font-bold uppercase text-[var(--color-forest-900)]">
                      1. Cultural &amp; Field Care
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-[var(--color-ink)]">
                      {analysis.prioritizedTreatmentSteps.cultural.map(
                        (s, i) => (
                          <li key={i}>{s}</li>
                        ),
                      )}
                    </ul>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                    <p className="text-xs font-bold uppercase text-[var(--color-forest-900)]">
                      2. Biological &amp; IPM
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-[var(--color-ink)]">
                      {analysis.prioritizedTreatmentSteps.biological.map(
                        (s, i) => (
                          <li key={i}>{s}</li>
                        ),
                      )}
                    </ul>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                    <p className="text-xs font-bold uppercase text-[var(--color-ink-subtle)]">
                      3. Safety-Gated Chemical
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-[var(--color-ink-muted)]">
                      {analysis.prioritizedTreatmentSteps.chemicalSafetyGated.map(
                        (s, i) => (
                          <li key={i}>{s}</li>
                        ),
                      )}
                    </ul>
                  </div>
                </div>
              ) : null}

              <Alert tone="info" title="Agronomy Safety Notice">
                {analysis.uncertaintyNotice}
              </Alert>
            </div>
          ) : (
            <Alert tone="info" title="Visit Saved">
              Your plant/leaf samples are saved in your workspace history.
              Open the Crop Check Report to run or review AI analysis anytime.
            </Alert>
          )}

          <div className="flex flex-wrap gap-3">
            <Link href="/scouting/report">
              <Button variant="primary">View Full Diagnosis Report</Button>
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                setSamples(createInitialSlots());
                setPhase('capture');
              }}
            >
              Scan Another Leaf
            </Button>
            <Link href="/crop-history">
              <Button variant="outline">View Crop History</Button>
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
          title="Review Plant Scan Before Running Gemini AI"
          description={`${plantDetectionMode === 'auto' ? 'Auto-Detect Original Plant Species (42 Karnataka Crops)' : plantDetectionMode.toUpperCase()} • Visit date: ${effectiveVisitDate}`}
          action={
            <StatusBadge tone="success">
              {validAttachedSamples.length} Valid Photo(s)
            </StatusBadge>
          }
        />
        <div className="mt-4 space-y-4">
          {saveError && <ErrorState description={saveError} />}
          <Alert tone="info" title="Automatic Original Plant Detection & Karnataka Dataset Grounding">
            Submitting instructs Gemini Vision to first identify the original plant/crop species from your photo(s), retrieve all matching records from the 72-record Karnataka Agronomic Knowledge Base, and generate an exact disease diagnosis, weather trigger correlation, and organic/chemical dosage plan.
          </Alert>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-[var(--color-ink)]">
              Attached Samples ({validAttachedSamples.length} of{' '}
              {MAX_SCOUTING_SAMPLES})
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
                        <StatusBadge tone={badge.tone}>
                          {badge.label}
                        </StatusBadge>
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

          {(selectedSymptoms.length > 0 || visitNotes.trim()) && (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 text-sm">
              <p className="font-semibold text-[var(--color-ink)]">
                Symptoms &amp; Visit Notes
              </p>
              <p className="mt-1 text-[var(--color-ink-muted)]">
                {[...selectedSymptoms, visitNotes.trim()]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={isAnalyzing}
                onClick={() => setPhase('capture')}
              >
                Back to Edit Samples
              </Button>
              <Button
                variant="ghost"
                disabled={isAnalyzing}
                onClick={handleCancelVisit}
              >
                Cancel Visit
              </Button>
            </div>
            <Button
              variant="primary"
              size="lg"
              disabled={isAnalyzing}
              onClick={() => void handleConfirmSave()}
            >
              {isAnalyzing
                ? 'Identifying Plant & Matching Karnataka Dataset...'
                : 'Submit & Analyze Crop'}
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  const progressPercent = Math.min(
    100,
    Math.round((validAttachedSamples.length / MIN_SCOUTING_SAMPLES) * 100),
  );
  const nextSlot =
    samples.find((s) => s.status === 'empty' || s.status === 'invalid') ??
    samples[samples.length - 1];
  const nextGuide = getPhotoAngleGuide(nextSlot?.slot ?? 1);

  return (
    <div className="space-y-6">
      {/* Plant Identification Mode Banner */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="success">
                Karnataka Agronomy Knowledge Base (42 Crops • 72 Disease Records)
              </StatusBadge>
              <StatusBadge tone="info">
                Auto Plant Species Recognition Active
              </StatusBadge>
            </div>
            <h2 className="mt-2 text-xl font-bold text-[var(--color-ink)]">
              Scan Any Plant or Leaf — Automatic Species &amp; Disease Detection
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Upload 1 photo for an instant plant identification &amp; Karnataka dataset diagnosis, or capture 5–6 photos across your plot for a full weekly scouting batch.
            </p>
          </div>
          <div className="w-full sm:w-72">
            <Select
              label="Plant Detection Mode"
              value={plantDetectionMode}
              onChange={(e) =>
                setPlantDetectionMode(e.target.value as 'auto' | SupportedCrop)
              }
              options={[
                {
                  value: 'auto',
                  label: '✨ Auto-Detect Original Plant from Photo',
                },
                ...CROP_CATALOG.map((c) => ({
                  value: c.id,
                  label: `${c.label} (${c.category})`,
                })),
              ]}
            />
          </div>
        </div>

        {canInstantScan && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-forest-700)] bg-[var(--color-leaf-50)] p-3.5">
              <div>
                <p className="text-sm font-bold text-[var(--color-forest-900)]">
                  {validAttachedSamples.length} leaf photo(s) ready for Species Classification &amp; Disease Diagnosis
                </p>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  Identify the plant species with Microsoft SpeciesClassification ML, or run the separate Crop Health &amp; Disease scan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  disabled={isIdentifyingSpecies || isAnalyzing}
                  onClick={() => void handleRunMicrosoftSpeciesIdentify()}
                >
                  {isIdentifyingSpecies
                    ? 'Identifying Species (Microsoft ML)...'
                    : 'Identify Species (Microsoft ML)'}
                </Button>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={isAnalyzing}
                  onClick={() => void handleConfirmSave()}
                >
                  {isAnalyzing
                    ? 'Detecting Plant & Disease...'
                    : 'Instant AI Plant & Disease Scan'}
                </Button>
              </div>
            </div>

            {speciesIdentifyError && (
              <Alert tone="error" title="Species Identification Error">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{speciesIdentifyError}</span>
                  <Button
                    variant="outline"
                    onClick={() => void handleRunMicrosoftSpeciesIdentify()}
                  >
                    Retry Species Scan
                  </Button>
                </div>
              </Alert>
            )}

            {msSpeciesResult && !isIdentifyingSpecies && (
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 space-y-3">
                {!msSpeciesResult.identified ? (
                  <Alert
                    tone="warning"
                    title="Unable to identify this plant confidently. Please upload a clearer photograph."
                  >
                    Microsoft SpeciesClassification model status:{' '}
                    {msSpeciesResult.modelStatus}. No species prediction was forced.
                  </Alert>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                            Microsoft SpeciesClassification Result
                          </span>
                          <StatusBadge tone="success">
                            {msSpeciesResult.confidencePct.toFixed(1)}% Confidence
                          </StatusBadge>
                          <StatusBadge
                            tone={
                              msSpeciesResult.isSupportedByCtrlAgri
                                ? 'info'
                                : 'neutral'
                            }
                          >
                            {msSpeciesResult.isSupportedByCtrlAgri
                              ? 'Supported Ctrl_Agri Crop'
                              : 'Outside 40-Crop Catalog'}
                          </StatusBadge>
                        </div>
                        <h3 className="mt-1 text-lg font-bold text-[var(--color-ink)]">
                          {msSpeciesResult.commonName}{' '}
                          <span className="text-sm font-normal italic text-[var(--color-ink-muted)]">
                            ({msSpeciesResult.scientificName})
                          </span>
                        </h3>
                        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                          {msSpeciesResult.shortPlantInfo}
                        </p>
                      </div>
                    </div>

                    {msSpeciesResult.topAlternatives.length > 0 && (
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                        {msSpeciesResult.topAlternatives
                          .slice(0, 4)
                          .map((alt) => (
                            <div
                              key={`${alt.classIndex}-${alt.rank}`}
                              className="flex items-center justify-between rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2.5 py-1.5 text-xs"
                            >
                              <span className="truncate pr-2 font-medium text-[var(--color-ink)]">
                                #{alt.rank} {alt.commonName}{' '}
                                <em className="text-[11px] text-[var(--color-ink-muted)]">
                                  ({alt.scientificName})
                                </em>
                              </span>
                              <span className="shrink-0 font-bold text-[var(--color-ink)]">
                                {alt.confidencePct.toFixed(1)}%
                              </span>
                            </div>
                          ))}
                      </div>
                    )}

                    <p className="text-xs font-medium text-[var(--color-forest-900)]">
                      {msSpeciesResult.diseaseDetectionNotice}
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Progress & Single Short Instruction */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
              {validAttachedSamples.length} attached ({MIN_SCOUTING_SAMPLES} recommended for full plot check)
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-[var(--color-ink)]">
              {batchCheck.canSubmit
                ? 'Ready to review and analyze'
                : `Next: ${nextGuide.title}`}
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              {batchCheck.canSubmit
                ? 'You can add 1 extra photo or tap Next below to run AI diagnosis.'
                : nextGuide.hint}
            </p>
          </div>
          <ListenButton
            lang={workspaceState.profile?.preferredLanguage}
            text={
              batchCheck.canSubmit
                ? `${validAttachedSamples.length} photos added. Ready to review and analyze.`
                : `${validAttachedSamples.length} photos added. ${nextGuide.title}. ${nextGuide.hint}`
            }
          />
        </div>
        <div
          className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[var(--color-surface-subtle)]"
          role="progressbar"
          aria-valuenow={validAttachedSamples.length}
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
          title="Leaf & Plant Photos"
          description="Tap Camera or Upload on Slot 1 for an instant plant & disease scan, or fill 5–6 slots for a full field check."
          action={
            <StatusBadge tone={canInstantScan ? 'success' : 'warning'}>
              {validAttachedSamples.length} photo(s) ready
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
                      <PhotoAngleDiagram
                        slot={sample.slot}
                        className="h-14 w-14"
                      />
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
                        placeholder="e.g., Coffee leaf rust spots / Arecanut yellowing"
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
                      <span>
                        {sample.status === 'empty' ? 'Camera' : 'Retake'}
                      </span>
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
                      <span>
                        {sample.status === 'empty' ? 'Upload' : 'Replace'}
                      </span>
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

      {/* Six-Sample Field Visit Testing (Pl@ntNet API) */}
      <PlantNetFieldTestSection
        cropName={activeCycle?.crop}
        visitLabel={`Visit Date: ${effectiveVisitDate}`}
      />

      {/* Large Visual Symptom Chips */}
      <Card>
        <CardHeader
          title="What do you see? (Optional)"
          description="Tap any signs you noticed on your plants. Even without selecting anything, Gemini Vision identifies the plant and symptoms directly from your photo."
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
              ? 'Hide crop cycle & date details'
              : `More details (${activeCycle ? activeCycle.crop : 'Auto-Detect'} • ${effectiveVisitDate})`}
          </button>

          {showVisitDetails && (
            <div className="mt-3 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {cropCycles.length > 0 ? (
                  <Select
                    label="Link to Farm Crop Cycle (Optional)"
                    value={activeCycle?.id ?? ''}
                    onChange={(e) => setSelectedCycleId(e.target.value)}
                    options={cropCycles.map((c) => ({
                      value: c.id,
                      label: `${c.crop.charAt(0).toUpperCase() + c.crop.slice(1)}${c.variety ? ` (${c.variety})` : ''} — Sown ${c.sowingDate}`,
                    }))}
                  />
                ) : (
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs text-[var(--color-ink-muted)]">
                    No active crop cycle needed for instant leaf scanning.{' '}
                    <Link href="/crop-cycles/new" className="font-semibold text-[var(--color-forest-800)] underline">
                      Add a farm crop cycle
                    </Link>{' '}
                    anytime for full NPK &amp; irrigation blueprints.
                  </div>
                )}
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
                    activeCycle && dasCheck.status === 'valid'
                      ? `Crop age on this date: ${dasCheck.das} DAS`
                      : undefined
                  }
                />
              </div>
              <Input
                label="Other Notes (Optional)"
                placeholder="e.g., Checked after morning irrigation in Kodagu / Haveri"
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
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="primary"
              size="lg"
              disabled={!canInstantScan || isAnalyzing}
              onClick={handleProceedToReview}
            >
              Next: Review &amp; Diagnose ({validAttachedSamples.length} Photo{validAttachedSamples.length === 1 ? '' : 's'})
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
