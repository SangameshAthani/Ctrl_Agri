'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { CropIllustration } from '@/components/ui/CropVisuals';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { normalizeCropIdentifier } from '@/lib/agronomy-dataset';
import {
  EMPTY_DEMO_STATE,
  loadDemoState,
  saveDemoState,
} from '@/lib/storage/demoStore';
import {
  clearPendingPublicScan,
  savePendingPublicScan,
  type PublicPlantScanResult,
} from '@/lib/storage/publicScanSession';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';
import {
  CROP_CATALOG,
  type CropMetadata,
  type SupportedCrop,
} from '@/types/crop';

/**
 * Regional, Kannada, Hindi, and botanical search keywords per crop ID
 * so instant search matches both canonical names and regional aliases/varieties.
 */
const CROP_SEARCH_ALIASES: Record<SupportedCrop, string> = {
  tomato: 'tamate solanum lycopersicum arka rakshak',
  rice: 'paddy bhatta sona masuri ir64 bpt5204 oryza sativa',
  cotton: 'hatti bt cotton hybrid dch32 gossypium',
  maize: 'corn mekkejola sweet corn zea mays',
  jowar: 'sorghum jola maldandi m35-1',
  ragi: 'finger millet GPU-28 indaf eleusine coracana',
  wheat: 'godhi durum bread dicoccum khapli',
  sugarcane: 'kabbu co-86032 saccharum',
  tobacco: 'hogesoppu fcv Virginia nicotiana',
  groundnut: 'peanut shenga kadlekai tm-v2 arachis hypogaea',
  soybean: 'soya bean js-335 glycine max',
  'tur-dal': 'red gram pigeon pea togari bsmr-736 maruti',
  pea: 'batani garden pea field pea green pea',
  coffee: 'arabica robusta sln-9 chandragiri cauvery coffea',
  arecanut: 'betel nut adike supari mangala thirthahalli',
  coconut: 'thengu tiptur tall chowghat cocos nucifera',
  'black-pepper': 'menasu panniyur karimunda piper nigrum',
  cardamom: 'yalakki elaichi malabar mudigere elettaria',
  turmeric: 'arishina haldi salem pratibha curcuma longa',
  ginger: 'shunti adrak rio de janeiro himachal zingiber',
  chilli: 'menasinakai byadgi guntur sankeshwar',
  'chilli-byadgi': 'byadgi kaddi dabbi dry red chilli haveri',
  'chilli-green': 'green chilli guntur sankeshwar pusa jwala',
  'chilli-birds-eye': 'birds eye chilli jeerige menasu gandhari',
  capsicum: 'bell pepper donne menasinakai indra',
  onion: 'eerulli bellary red araka kalyan allium cepa',
  garlic: 'bellulli jamnagar gadag allium sativum',
  potato: 'alugadde kufri jyoti hassan solanum tuberosum',
  'sweet-potato': 'genasu sree bhadra ipomoea batatas',
  'sweet-corn': 'sweet corn sugar75 golden cob',
  brinjal: 'eggplant badanekayi mattu gulla aubergine',
  mango: 'mavu alphonso badami totapuri neelam',
  grapes: 'drakshi thompson seedless sharad sonaka',
  pomegranate: 'dalimbe bhagwa ganesh arakta',
  banana: 'bale nanjangud rasabale elakki grand naine',
  rose: 'gulabi dutch rose first red taj mahal',
  jasmine: 'mallige mysore mallige udupi mallige hadagali',
  chrysanthemum: 'sevanthi yellow white chandrika',
  marigold: 'chendu huvu african french orange',
  gerbera: 'gerbera daisy polyhouse cut flower',
};

function parseDataUrlToCleanBase64(
  dataUrl: string,
  fallbackMimeType: string
): {
  cleanBase64: string;
  mimeType: string;
  previewDataUrl: string;
} | null {
  const trimmed = dataUrl.trim();
  const match = trimmed.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i
  );
  if (!match) {
    return null;
  }
  const detectedMime = match[1].toLowerCase();
  const mimeType =
    detectedMime === 'image/jpg'
      ? 'image/jpeg'
      : detectedMime === 'image/png' ||
        detectedMime === 'image/webp' ||
        detectedMime === 'image/jpeg'
      ? detectedMime
      : fallbackMimeType;
  const cleanBase64 = match[2].replace(/\s+/g, '');
  if (!cleanBase64) {
    return null;
  }
  return {
    cleanBase64,
    mimeType,
    previewDataUrl: `data:${mimeType};base64,${cleanBase64}`,
  };
}

function readFileAsDataUrlFallback(file: File): Promise<{
  width: number;
  height: number;
  mimeType: string;
  cleanBase64: string;
  previewDataUrl: string;
} | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        resolve(null);
        return;
      }
      const parsed = parseDataUrlToCleanBase64(
        reader.result,
        file.type || 'image/jpeg'
      );
      if (!parsed) {
        resolve(null);
        return;
      }
      resolve({
        width: 800,
        height: 600,
        mimeType: parsed.mimeType,
        cleanBase64: parsed.cleanBase64,
        previewDataUrl: parsed.previewDataUrl,
      });
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function readQuickScanImageFile(file: File): Promise<{
  width: number;
  height: number;
  mimeType: string;
  cleanBase64: string;
  previewDataUrl: string;
} | null> {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/') || file.size === 0) {
      resolve(null);
      return;
    }

    const preferredMime =
      file.type === 'image/png'
        ? 'image/png'
        : file.type === 'image/webp'
        ? 'image/webp'
        : 'image/jpeg';

    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      try {
        const maxDim = 1024;
        const scale = Math.min(
          1,
          maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
        );
        const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
        const targetH = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          void readFileAsDataUrlFallback(file).then(resolve);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const rawDataUrl =
          preferredMime === 'image/png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL(preferredMime, 0.88);
        URL.revokeObjectURL(url);

        const parsed = parseDataUrlToCleanBase64(rawDataUrl, preferredMime);
        if (!parsed) {
          void readFileAsDataUrlFallback(file).then(resolve);
          return;
        }

        resolve({
          width: img.naturalWidth || targetW,
          height: img.naturalHeight || targetH,
          mimeType: parsed.mimeType,
          cleanBase64: parsed.cleanBase64,
          previewDataUrl: parsed.previewDataUrl,
        });
      } catch {
        URL.revokeObjectURL(url);
        void readFileAsDataUrlFallback(file).then(resolve);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      void readFileAsDataUrlFallback(file).then(resolve);
    };
    img.src = url;
  });
}

export default function WelcomePage() {
  const router = useRouter();
  const { user: firebaseUser } = useFirebase();
  const snapshot = useDemoWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [promptCrop, setPromptCrop] = useState<CropMetadata | null>(null);

  // Quick Guest AI Plant Scanner state (connected to Microsoft SpeciesClassification ONNX service)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingScanFileMeta, setPendingScanFileMeta] = useState<{
    fileName: string;
    fileSizeBytes: number;
    width: number;
    height: number;
    mimeType: string;
    cleanBase64: string;
    previewDataUrl: string;
  } | null>(null);
  const [scanPreviewBase64, setScanPreviewBase64] = useState<string | null>(
    null
  );
  const [isScanningPlant, setIsScanningPlant] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<PublicPlantScanResult | null>(
    null
  );

  const isSignedIn = Boolean(
    firebaseUser || (snapshot.ok && snapshot.data.profile)
  );

  const filteredCrops = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return CROP_CATALOG;

    const normalizedMatch = normalizeCropIdentifier(query);

    return CROP_CATALOG.filter((crop) => {
      if (normalizedMatch && crop.id === normalizedMatch) {
        return true;
      }
      const aliasText = CROP_SEARCH_ALIASES[crop.id] ?? '';
      const searchable = `${crop.label} ${crop.id} ${crop.category} ${crop.karnatakaRegions} ${aliasText}`.toLowerCase();
      return searchable.includes(query);
    });
  }, [searchQuery]);

  function persistSelectedCropToDraft(cropId: SupportedCrop) {
    const existing = loadDemoState();
    const baseState = existing.ok ? existing.data : EMPTY_DEMO_STATE;
    saveDemoState({
      ...baseState,
      onboardingDraft: {
        step: baseState.onboardingDraft?.step ?? 1,
        ...baseState.onboardingDraft,
        cycle: {
          ...baseState.onboardingDraft?.cycle,
          crop: cropId,
        },
        savedAt: new Date().toISOString(),
      },
    });
    notifyDemoStoreChanged();
  }

  async function runMicrosoftSpeciesScan(meta: {
    fileName: string;
    fileSizeBytes: number;
    width: number;
    height: number;
    mimeType: string;
    cleanBase64: string;
    previewDataUrl: string;
  }) {
    setScanError(null);
    setIsScanningPlant(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 25_000);

    try {
      const response = await fetch('/api/v1/species/identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: meta.fileName,
          mimeType: meta.mimeType,
          imageBase64: meta.cleanBase64,
          topK: 5,
        }),
        signal: controller.signal,
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        identified?: boolean;
        isPlant?: boolean;
        statusMessage?: string;
        modelStatus?: string;
        scientificName?: string;
        commonName?: string;
        kannadaName?: string;
        confidence?: number;
        confidencePct?: number;
        classIndex?: number | null;
        topAlternatives?: PublicPlantScanResult['topAlternatives'];
        shortPlantInfo?: string;
        isSupportedByCtrlAgri?: boolean;
        matchedCropId?: SupportedCrop | null;
        matchType?: PublicPlantScanResult['matchType'];
        cropMaintenanceInfo?: PublicPlantScanResult['cropMaintenanceInfo'];
        diseaseDetectionNotice?: string;
        modelInfo?: PublicPlantScanResult['modelInfo'];
        analyzedAt?: string;
        error?: string;
      };

      if (!response.ok || !payload.ok) {
        setScanError(
          payload.error ??
            'Microsoft Species Classification service is temporarily unavailable. Your image is preserved — please click Retry Scan.'
        );
        return;
      }

      const isIdentifiedPlant = Boolean(payload.identified && payload.isPlant);
      const mappedResult: PublicPlantScanResult = {
        ok: true,
        isPlant: isIdentifiedPlant,
        identified: Boolean(payload.identified),
        rejectionReason: isIdentifiedPlant
          ? undefined
          : 'Unable to identify this plant confidently. Please upload a clearer photograph.',
        statusMessage:
          payload.statusMessage ??
          'Unable to identify this plant confidently. Please upload a clearer photograph.',
        modelStatus: payload.modelStatus ?? 'low-confidence',
        commonName: payload.commonName ?? '',
        kannadaName: payload.kannadaName ?? '',
        botanicalName: payload.scientificName ?? '',
        scientificName: payload.scientificName ?? '',
        confidenceScore:
          typeof payload.confidence === 'number' ? payload.confidence : 0,
        confidencePct:
          typeof payload.confidencePct === 'number'
            ? payload.confidencePct
            : typeof payload.confidence === 'number'
            ? Number((payload.confidence * 100).toFixed(2))
            : 0,
        classIndex: payload.classIndex ?? null,
        topAlternatives: payload.topAlternatives ?? [],
        shortPlantInfo: payload.shortPlantInfo ?? '',
        isSupportedByCtrlAgri: Boolean(payload.isSupportedByCtrlAgri),
        matchedCropId: payload.matchedCropId ?? null,
        matchType: payload.matchType ?? 'unidentified',
        cropCategory:
          payload.cropMaintenanceInfo?.cropCategory ??
          (payload.isSupportedByCtrlAgri
            ? 'Supported Karnataka Crop'
            : 'Botanical Species'),
        cropMaintenanceInfo: payload.cropMaintenanceInfo ?? null,
        diseaseDetectionNotice: payload.diseaseDetectionNotice,
        modelInfo: payload.modelInfo,
        imageQualityResult: isIdentifiedPlant ? 'acceptable' : 'non-leaf',
        analyzedAt: payload.analyzedAt ?? new Date().toISOString(),
      };

      setScanResult(mappedResult);

      if (!mappedResult.isPlant) {
        clearPendingPublicScan();
        return;
      }

      if (mappedResult.matchedCropId) {
        persistSelectedCropToDraft(mappedResult.matchedCropId);
      }

      savePendingPublicScan({
        fileName: meta.fileName,
        mimeType: meta.mimeType,
        fileSizeBytes: meta.fileSizeBytes,
        width: meta.width,
        height: meta.height,
        imageBase64: meta.previewDataUrl,
        result: mappedResult,
        savedAt: new Date().toISOString(),
      });
    } catch (err) {
      const isTimeout =
        err instanceof DOMException && err.name === 'AbortError';
      setScanError(
        isTimeout
          ? 'Species identification request timed out. Your photo is preserved — please click Retry Scan.'
          : 'Could not reach the Microsoft Species Classification backend. Your photo is preserved — please check your connection and click Retry Scan.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      setIsScanningPlant(false);
    }
  }

  async function handleQuickPlantPhotoChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setScanError(null);
    setScanResult(null);

    if (!file.type.startsWith('image/')) {
      setScanError(
        'Invalid file type. Please upload a valid JPEG, PNG, or WebP plant photograph.'
      );
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setScanError(
        'Image file is too large (>15MB). Please select a smaller or compressed plant photograph.'
      );
      return;
    }

    const decoded = await readQuickScanImageFile(file);
    if (!decoded) {
      setScanError(
        'Could not read this image file. Please take or upload a clear JPG, PNG, or WebP leaf/plant photo.'
      );
      return;
    }

    const fileMeta = {
      fileName: file.name,
      fileSizeBytes: file.size,
      width: decoded.width,
      height: decoded.height,
      mimeType: decoded.mimeType,
      cleanBase64: decoded.cleanBase64,
      previewDataUrl: decoded.previewDataUrl,
    };

    setPendingScanFileMeta(fileMeta);
    setScanPreviewBase64(decoded.previewDataUrl);
    await runMicrosoftSpeciesScan(fileMeta);
  }

  function handleResetQuickScan() {
    setPendingScanFileMeta(null);
    setScanPreviewBase64(null);
    setScanResult(null);
    setScanError(null);
    setIsScanningPlant(false);
    clearPendingPublicScan();
  }

  function handleSignInForFullReport() {
    if (isSignedIn) {
      router.push('/scouting/capture?fromPublicScan=1');
      return;
    }
    const cropQuery = scanResult?.matchedCropId
      ? `&crop=${encodeURIComponent(scanResult.matchedCropId)}`
      : '';
    router.push(`/sign-in?fromPublicScan=1${cropQuery}`);
  }

  function handleCreateAccountForFullReport() {
    if (isSignedIn) {
      router.push('/scouting/capture?fromPublicScan=1');
      return;
    }
    const cropQuery = scanResult?.matchedCropId
      ? `&crop=${encodeURIComponent(scanResult.matchedCropId)}`
      : '';
    router.push(`/create-account?fromPublicScan=1${cropQuery}`);
  }

  function handleStartCropCycleFromScan() {
    if (!scanResult?.matchedCropId) return;
    persistSelectedCropToDraft(scanResult.matchedCropId);
    if (isSignedIn) {
      router.push(
        `/crop-cycles/new?crop=${encodeURIComponent(scanResult.matchedCropId)}`
      );
      return;
    }
    const foundCrop = CROP_CATALOG.find(
      (c) => c.id === scanResult.matchedCropId
    );
    if (foundCrop) {
      setPromptCrop(foundCrop);
    }
  }

  function handleCropCardClick(crop: CropMetadata) {
    persistSelectedCropToDraft(crop.id);

    if (isSignedIn) {
      router.push(`/crop-cycles/new?crop=${encodeURIComponent(crop.id)}`);
      return;
    }

    setPromptCrop(crop);
  }

  function handleContinueToSignIn() {
    if (!promptCrop) return;
    const cropId = promptCrop.id;
    persistSelectedCropToDraft(cropId);
    setPromptCrop(null);
    router.push(`/sign-in?crop=${encodeURIComponent(cropId)}`);
  }

  function handleContinueToCreateAccount() {
    if (!promptCrop) return;
    const cropId = promptCrop.id;
    persistSelectedCropToDraft(cropId);
    setPromptCrop(null);
    router.push(`/create-account?crop=${encodeURIComponent(cropId)}`);
  }

  return (
    <AppShell workspace="public">
      <PageHeader
        breadcrumbs={[{ label: 'Ctrl_Agri' }, { label: 'Overview' }]}
        title="Calm, field-ready crop monitoring"
        description="Track crop age in Days After Sowing (DAS), receive live hyper-local microclimate advisories, generate acreage-scaled Karnataka NPK blueprints, and run Gemini AI leaf checks across 40+ crops."
        actions={
          isSignedIn ? (
            <>
              <Link href="/dashboard">
                <Button variant="primary">Open Dashboard</Button>
              </Link>
              <Link href="/crop-cycles/new">
                <Button variant="outline">New Crop Cycle</Button>
              </Link>
            </>
          ) : (
            <>
              <Link href="/create-account">
                <Button variant="primary">Create Farm Account</Button>
              </Link>
              <Link href="/sign-in">
                <Button variant="outline">Sign in</Button>
              </Link>
            </>
          )
        }
      />

      {/* Quick AI Plant Identifier connected to Microsoft SpeciesClassification */}
      <Card>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="success">No Login Required</StatusBadge>
              <StatusBadge tone="info">
                Microsoft SpeciesClassification ML (5,266 Species)
              </StatusBadge>
            </div>
            <h2 className="text-lg font-bold text-[var(--color-ink)]">
              Quick AI Plant Identifier (No Login Required)
            </h2>
            <p className="text-sm text-[var(--color-ink-muted)]">
              Upload or snap a plant photograph to run Microsoft Species Classification inference, view top species predictions, and connect to Ctrl_Agri crop maintenance guidance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              capture="environment"
              onChange={handleQuickPlantPhotoChange}
              className="hidden"
              aria-label="Take Photo or Upload Leaf/Plant Image"
            />
            <Button
              variant="primary"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanningPlant}
            >
              {isScanningPlant
                ? 'Analyzing Plant Species...'
                : 'Take Photo or Upload Leaf/Plant Image'}
            </Button>
            {pendingScanFileMeta && !isScanningPlant && (
              <Button
                variant="outline"
                onClick={() => void runMicrosoftSpeciesScan(pendingScanFileMeta)}
              >
                Scan / Analyze Plant
              </Button>
            )}
          </div>
        </div>

        {scanError && (
          <div
            role="alert"
            className="mt-4 rounded-[var(--radius-md)] border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{scanError}</p>
              <div className="flex flex-wrap gap-2">
                {pendingScanFileMeta && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      void runMicrosoftSpeciesScan(pendingScanFileMeta)
                    }
                    disabled={isScanningPlant}
                  >
                    Retry Scan
                  </Button>
                )}
                <Button
                  variant="ghost"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload Another Photo
                </Button>
              </div>
            </div>
          </div>
        )}

        {(scanPreviewBase64 || isScanningPlant) && (
          <div className="mt-4 rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)] p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              {scanPreviewBase64 && (
                <div className="space-y-2 shrink-0 sm:w-48">
                  <div className="relative h-40 w-full overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-black/5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={scanPreviewBase64}
                      alt="Uploaded leaf or plant sample preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  {pendingScanFileMeta && (
                    <div className="flex flex-col gap-1.5">
                      <Button
                        variant="secondary"
                        className="w-full justify-center text-xs"
                        onClick={() =>
                          void runMicrosoftSpeciesScan(pendingScanFileMeta)
                        }
                        disabled={isScanningPlant}
                      >
                        {isScanningPlant
                          ? 'Running Inference...'
                          : 'Re-Run Species Scan'}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-3">
                {isScanningPlant && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                  >
                    <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-forest-900)] border-t-transparent" />
                    <div>
                      <p className="text-sm font-bold text-[var(--color-ink)]">
                        Running Microsoft SpeciesClassification ONNX inference...
                      </p>
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        Evaluating 560×560 NCHW tensor across 5,266 plant &amp; botanical species classes.
                      </p>
                    </div>
                  </div>
                )}

                {!isScanningPlant && scanResult && !scanResult.isPlant && (
                  <div
                    role="alert"
                    className="rounded-[var(--radius-md)] border border-[#F59E0B] bg-[#FFFBEB] p-4 text-[#92400E]"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-sm font-bold text-[#B45309]"
                      >
                        !
                      </span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <h3 className="text-sm font-bold text-[#78350F]">
                          Unable to identify this plant confidently. Please upload a clearer photograph.
                        </h3>
                        <p className="text-xs text-[#92400E]">
                          The Microsoft Species Classification model could not verify a clear plant species in this image (model status: {scanResult.modelStatus ?? 'low-confidence'}). Never forcing an uncertain species prediction.
                        </p>
                        <div className="pt-2 flex flex-wrap gap-2">
                          <Button
                            variant="primary"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            Try Another Photo
                          </Button>
                          {pendingScanFileMeta && (
                            <Button
                              variant="outline"
                              onClick={() =>
                                void runMicrosoftSpeciesScan(pendingScanFileMeta)
                              }
                            >
                              Retry Scan
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            onClick={handleResetQuickScan}
                          >
                            Clear
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {!isScanningPlant && scanResult && scanResult.isPlant && (
                  <div className="space-y-3">
                    {/* Identified Plant Result Card */}
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          {scanResult.matchedCropId && (
                            <CropIllustration
                              crop={scanResult.matchedCropId}
                              className="h-12 w-12 shrink-0"
                            />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
                                Identified Plant Species
                              </span>
                              <StatusBadge tone="success">
                                {(scanResult.confidencePct ??
                                  Math.round(
                                    scanResult.confidenceScore * 100
                                  )).toFixed(1)}
                                % Confidence
                              </StatusBadge>
                              <StatusBadge
                                tone={
                                  scanResult.isSupportedByCtrlAgri
                                    ? 'info'
                                    : 'neutral'
                                }
                              >
                                {scanResult.isSupportedByCtrlAgri
                                  ? `Supported: ${scanResult.cropCategory}`
                                  : 'Botanical Species (Outside 40-Crop Catalog)'}
                              </StatusBadge>
                            </div>
                            <h3 className="mt-1 text-xl font-bold text-[var(--color-ink)]">
                              {scanResult.commonName}
                            </h3>
                            <p className="text-sm font-medium text-[var(--color-ink-muted)]">
                              {scanResult.kannadaName ? (
                                <>{scanResult.kannadaName} • </>
                              ) : null}
                              Scientific Name:{' '}
                              <span className="italic font-semibold text-[var(--color-ink)]">
                                {scanResult.scientificName ||
                                  scanResult.botanicalName}
                              </span>
                            </p>
                          </div>
                        </div>

                        <Button
                          variant="ghost"
                          onClick={handleResetQuickScan}
                        >
                          Scan Another Plant
                        </Button>
                      </div>

                      {/* Short Plant Information & Model Identification Status */}
                      <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs space-y-1.5">
                        <p className="text-[var(--color-ink)] leading-relaxed">
                          <span className="font-bold">Plant Information: </span>
                          {scanResult.shortPlantInfo}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--color-ink-muted)]">
                          <span>
                            <strong className="text-[var(--color-ink)]">
                              Model Status:
                            </strong>{' '}
                            {scanResult.statusMessage || scanResult.modelStatus}
                          </span>
                          {scanResult.modelInfo && (
                            <span>
                              <strong className="text-[var(--color-ink)]">
                                Model:
                              </strong>{' '}
                              {scanResult.modelInfo.name} (
                              {scanResult.modelInfo.version} •{' '}
                              {scanResult.modelInfo.inferenceLatencyMs}ms)
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Top Alternative Species */}
                      {scanResult.topAlternatives &&
                        scanResult.topAlternatives.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
                              Top Alternative Species Predictions
                            </p>
                            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                              {scanResult.topAlternatives
                                .slice(0, 4)
                                .map((alt) => (
                                  <div
                                    key={`${alt.classIndex}-${alt.rank}`}
                                    className="flex items-center justify-between rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2.5 py-1.5 text-xs"
                                  >
                                    <div className="min-w-0 pr-2">
                                      <p className="truncate font-semibold text-[var(--color-ink)]">
                                        #{alt.rank} {alt.commonName}
                                      </p>
                                      <p className="truncate text-[11px] italic text-[var(--color-ink-muted)]">
                                        {alt.scientificName}
                                      </p>
                                    </div>
                                    <span className="shrink-0 rounded bg-[var(--color-surface)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--color-ink)] border border-[var(--color-border)]">
                                      {alt.confidencePct.toFixed(1)}%
                                    </span>
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}
                    </div>

                    {/* Connected Ctrl_Agri Crop Information & Maintenance Guidance (only when supported) */}
                    {scanResult.isSupportedByCtrlAgri &&
                      scanResult.cropMaintenanceInfo && (
                        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-xs font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                                Connected Ctrl_Agri Crop Maintenance Guidance
                              </span>
                              <h4 className="text-sm font-bold text-[var(--color-ink)]">
                                {scanResult.cropMaintenanceInfo.cropName} (
                                {scanResult.cropMaintenanceInfo.botanicalName}) —
                                Karnataka Cultivation Profile
                              </h4>
                            </div>
                            <Button
                              variant="outline"
                              onClick={handleStartCropCycleFromScan}
                            >
                              Start {scanResult.cropMaintenanceInfo.cropName} Cycle
                            </Button>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                            <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2.5">
                              <p className="font-bold text-[var(--color-ink)]">
                                Regions &amp; Season
                              </p>
                              <p className="mt-0.5 text-[var(--color-ink-muted)]">
                                {scanResult.cropMaintenanceInfo.karnatakaRegions}
                              </p>
                              <p className="mt-1 font-medium text-[var(--color-ink)]">
                                Season: {scanResult.cropMaintenanceInfo.season} (
                                {scanResult.cropMaintenanceInfo.cropDurationDays}{' '}
                                days)
                              </p>
                            </div>

                            <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2.5">
                              <p className="font-bold text-[var(--color-ink)]">
                                Soil &amp; Optimal Climate
                              </p>
                              <p className="mt-0.5 text-[var(--color-ink-muted)]">
                                {scanResult.cropMaintenanceInfo.soilType} (pH{' '}
                                {scanResult.cropMaintenanceInfo.optimalSoilPh})
                              </p>
                              <p className="mt-1 font-medium text-[var(--color-ink)]">
                                Temp:{' '}
                                {scanResult.cropMaintenanceInfo.optimalTempC}°C •
                                Humidity:{' '}
                                {
                                  scanResult.cropMaintenanceInfo
                                    .optimalHumidityPct
                                }
                                %
                              </p>
                            </div>

                            <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2.5">
                              <p className="font-bold text-[var(--color-ink)]">
                                Irrigation &amp; Watering Plan
                              </p>
                              <p className="mt-0.5 text-[var(--color-ink-muted)]">
                                {scanResult.cropMaintenanceInfo.irrigationMethod}{' '}
                                ({scanResult.cropMaintenanceInfo.waterRequirementMm}{' '}
                                mm)
                              </p>
                              <p className="mt-1 font-medium text-[var(--color-ink)]">
                                {
                                  scanResult.cropMaintenanceInfo
                                    .wateringSchedulePlan
                                }
                              </p>
                            </div>
                          </div>

                          {scanResult.cropMaintenanceInfo
                            .preventiveMaintenanceTips.length > 0 && (
                            <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2.5 text-xs">
                              <p className="font-bold text-[var(--color-ink)]">
                                General Preventive Maintenance Practices:
                              </p>
                              <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[var(--color-ink-muted)]">
                                {scanResult.cropMaintenanceInfo.preventiveMaintenanceTips.map(
                                  (tip, idx) => (
                                    <li key={idx}>{tip}</li>
                                  )
                                )}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}

                    {/* Important Distinction & Separate Disease / Crop Health Workflow Card */}
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-forest-900)]/30 bg-[var(--color-leaf-50)]/60 p-4">
                      <div className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-forest-900)] text-xs font-bold text-white"
                        >
                          🌿
                        </span>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-bold text-[var(--color-ink)]">
                            Species Identification Complete — Separate Crop Health &amp; Disease Analysis Available
                          </h4>
                          <p className="mt-1 text-xs font-semibold text-[var(--color-forest-900)]">
                            {scanResult.diseaseDetectionNotice ||
                              'Species identification is NOT disease detection. No plant disease or chemical treatment is assumed from species identification alone.'}
                          </p>
                          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                            Your scanned photo of{' '}
                            <span className="font-semibold text-[var(--color-ink)]">
                              {scanResult.commonName}
                            </span>{' '}
                            is saved in this session. Continue to the separate Crop Health &amp; Leaf Disease Analysis workflow to inspect leaf symptoms, 0–100 health score, and live Open-Meteo weather risks.
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2.5">
                            <Button
                              variant="primary"
                              onClick={handleSignInForFullReport}
                            >
                              {isSignedIn
                                ? 'Open Separate Disease & Health Scanner'
                                : 'Sign in for Separate Disease & Health Analysis'}
                            </Button>
                            {!isSignedIn && (
                              <Button
                                variant="outline"
                                onClick={handleCreateAccountForFullReport}
                              >
                                Create Free Farm Account
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Card>

      <section aria-labelledby="crop-grid-heading" className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="crop-grid-heading"
              className="text-base font-bold text-[var(--color-ink)]"
            >
              Select a Crop to Start a Cycle
            </h2>
            <p className="text-xs text-[var(--color-ink-muted)]">
              Showing {filteredCrops.length} of {CROP_CATALOG.length} Karnataka crops
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 40+ crops..."
              aria-label="Search 40+ crops"
              className="w-full rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)] focus:border-[var(--color-forest-900)] focus:outline-none focus:ring-2 focus:ring-[var(--color-forest-900)]/20"
            />
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-xs font-semibold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {filteredCrops.length === 0 ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center">
            <p className="text-sm font-semibold text-[var(--color-ink)]">
              No crops matched &ldquo;{searchQuery}&rdquo;
            </p>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Try searching by crop name or regional variety (e.g., Byadgi, Paddy, Ragi, Coffee, Mallige, Tur Dal).
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-3 inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)]"
            >
              Show all {CROP_CATALOG.length} crops
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {filteredCrops.map((crop) => (
              <button
                key={crop.id}
                type="button"
                onClick={() => handleCropCardClick(crop)}
                className="group flex items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-left transition hover:border-[var(--color-forest-900)] hover:bg-[var(--color-leaf-50)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--color-forest-900)]"
              >
                <CropIllustration
                  crop={crop.id}
                  className="h-9 w-9 shrink-0 transition-transform group-hover:scale-105"
                />
                <span className="line-clamp-2 text-xs font-semibold leading-snug text-[var(--color-ink)] group-hover:text-[var(--color-forest-900)]">
                  {crop.label}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <Card>
        <CardHeader
          title="Get Started with Ctrl_Agri"
          description="Sign in with your Google account or register your farm profile to track crop cycles, live Open-Meteo field weather, and bilingual English & Kannada Gemini AI scouting reports."
        />
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/create-account">
            <Button variant="primary">Set Up Farm &amp; First Crop Cycle</Button>
          </Link>
          <Link href="/sign-in">
            <Button variant="secondary">Sign In to Account</Button>
          </Link>
          <Link href="/privacy">
            <Button variant="ghost">Privacy Policy</Button>
          </Link>
          <Link href="/terms">
            <Button variant="ghost">Terms of Use</Button>
          </Link>
        </div>
      </Card>

      {promptCrop && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-prompt-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPromptCrop(null)}
        >
          <div
            className="w-full max-w-md rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <CropIllustration
                crop={promptCrop.id}
                className="h-11 w-11 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
                  Selected Crop
                </p>
                <h3
                  id="auth-prompt-title"
                  className="truncate text-lg font-bold text-[var(--color-ink)]"
                >
                  {promptCrop.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPromptCrop(null)}
                aria-label="Close dialog"
                className="rounded-md p-1.5 text-sm font-semibold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
              >
                ✕
              </button>
            </div>

            <p className="mt-3 text-sm text-[var(--color-ink-muted)]">
              Sign in to your existing farm account or create a new farm account to start your{' '}
              <span className="font-semibold text-[var(--color-ink)]">
                {promptCrop.label}
              </span>{' '}
              crop cycle. Your selected plant will be saved automatically.
            </p>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <Button
                variant="primary"
                className="w-full justify-center"
                onClick={handleContinueToCreateAccount}
              >
                Create New Farm Account
              </Button>
              <Button
                variant="outline"
                className="w-full justify-center"
                onClick={handleContinueToSignIn}
              >
                Sign in to Existing Account
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
