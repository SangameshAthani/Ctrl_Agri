'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import {
  AGRI_IMAGES,
  AgriFeatureIcon,
  CircularProgressRing,
  CropIllustration,
  CropPhotoThumb,
} from '@/components/ui/CropVisuals';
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

type CropGroupFilter = 'all' | 'vegetables' | 'grains' | 'plantation' | 'fruits-flowers';

function matchesCropGroup(crop: CropMetadata, group: CropGroupFilter): boolean {
  if (group === 'all') return true;
  const cat = crop.category.toLowerCase();
  if (group === 'vegetables') {
    return cat.includes('vegetable') || cat.includes('spice') || cat.includes('tuber') || cat.includes('bulb');
  }
  if (group === 'grains') {
    return cat.includes('cereal') || cat.includes('millet') || cat.includes('pulse') || cat.includes('oilseed');
  }
  if (group === 'plantation') {
    return cat.includes('plantation') || cat.includes('commercial') || cat.includes('fibre') || cat.includes('cash');
  }
  if (group === 'fruits-flowers') {
    return cat.includes('fruit') || cat.includes('floriculture') || cat.includes('flower');
  }
  return true;
}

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
  const [cropGroup, setCropGroup] = useState<CropGroupFilter>('all');
  const [promptCrop, setPromptCrop] = useState<CropMetadata | null>(null);

  // Quick Guest AI Plant Scanner state (connected to Pl@ntNet v2 API)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const scanAbortControllerRef = useRef<AbortController | null>(null);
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
    const normalizedMatch = query ? normalizeCropIdentifier(query) : null;

    return CROP_CATALOG.filter((crop) => {
      if (!matchesCropGroup(crop, cropGroup)) {
        return false;
      }
      if (!query) return true;
      if (normalizedMatch && crop.id === normalizedMatch) {
        return true;
      }
      const aliasText = CROP_SEARCH_ALIASES[crop.id] ?? '';
      const searchable = `${crop.label} ${crop.id} ${crop.category} ${crop.karnatakaRegions} ${aliasText}`.toLowerCase();
      return searchable.includes(query);
    });
  }, [searchQuery, cropGroup]);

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
    if (scanAbortControllerRef.current) {
      scanAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    scanAbortControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 18_000);

    setScanError(null);
    setIsScanningPlant(true);

    try {
      const response = await fetch('/api/v1/plantnet/identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: meta.cleanBase64,
          organ: 'auto',
        }),
        signal: controller.signal,
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        status?: 'identified' | 'uncertain' | 'failed';
        identified?: boolean;
        isUncertain?: boolean;
        message?: string;
        commonName?: string;
        scientificName?: string;
        family?: string;
        genus?: string;
        score?: number;
        confidencePct?: number;
        matches?: Array<{
          rank: number;
          commonName: string;
          scientificName: string;
          scientificNameWithoutAuthor: string;
          family: string;
          genus: string;
          score: number;
          confidencePct: number;
          matchedCropId: SupportedCrop | null;
        }>;
        shortDescription?: string;
        matchedCropId?: SupportedCrop | null;
        isSupportedByCtrlAgri?: boolean;
        cropMaintenanceInfo?: PublicPlantScanResult['cropMaintenanceInfo'];
        responseTimeMs?: number;
        analyzedAt?: string;
        error?: string;
      };

      if (!response.ok || payload.ok === false) {
        setScanError(
          payload.error ??
            payload.message ??
            'Pl@ntNet identification service is temporarily unavailable. Your image is preserved — please click Retry Scan.'
        );
        return;
      }

      const isIdentifiedPlant = Boolean(
        payload.identified && payload.status === 'identified'
      );
      const topMatches = Array.isArray(payload.matches) ? payload.matches : [];
      const mappedAlternatives: NonNullable<
        PublicPlantScanResult['topAlternatives']
      > = topMatches.slice(0, 5).map((m, idx) => ({
        rank: m.rank ?? idx + 1,
        classIndex: idx,
        commonName: m.commonName,
        scientificName: m.scientificNameWithoutAuthor || m.scientificName,
        confidence: m.score,
        confidencePct: m.confidencePct,
        matchedCropId: m.matchedCropId ?? null,
      }));

      const mappedResult: PublicPlantScanResult = {
        ok: true,
        isPlant: isIdentifiedPlant,
        identified: isIdentifiedPlant,
        rejectionReason: isIdentifiedPlant
          ? undefined
          : 'Plant identification is uncertain. Please capture another photograph showing clear leaves, flowers, or fruits.',
        statusMessage:
          payload.message ??
          (isIdentifiedPlant
            ? 'Identified via Pl@ntNet v2 Botanical Engine'
            : 'Plant identification is uncertain. Please capture another photograph showing clear leaves, flowers, or fruits.'),
        modelStatus: payload.status ?? (isIdentifiedPlant ? 'identified' : 'uncertain'),
        commonName: payload.commonName ?? '',
        kannadaName: payload.cropMaintenanceInfo?.kannadaName ?? '',
        botanicalName: payload.scientificName ?? '',
        scientificName: payload.scientificName ?? '',
        family: payload.family ?? 'Unknown family',
        genus: payload.genus ?? 'Unknown genus',
        responseTimeMs: payload.responseTimeMs,
        confidenceScore:
          typeof payload.score === 'number' ? payload.score : 0,
        confidencePct:
          typeof payload.confidencePct === 'number'
            ? payload.confidencePct
            : typeof payload.score === 'number'
            ? Number((payload.score * 100).toFixed(1))
            : 0,
        classIndex: null,
        topAlternatives: mappedAlternatives,
        shortPlantInfo:
          payload.shortDescription ??
          `${payload.commonName ?? 'Plant'} (${payload.scientificName ?? ''}) — Family: ${payload.family ?? 'N/A'}`,
        isSupportedByCtrlAgri: Boolean(payload.isSupportedByCtrlAgri),
        matchedCropId: payload.matchedCropId ?? null,
        matchType: payload.matchedCropId
          ? 'exact-species'
          : isIdentifiedPlant
          ? 'unsupported-plant'
          : 'unidentified',
        cropCategory:
          payload.cropMaintenanceInfo?.cropCategory ??
          (payload.isSupportedByCtrlAgri
            ? 'Supported Karnataka Crop'
            : payload.family
            ? `Family: ${payload.family}`
            : 'Botanical Species'),
        cropMaintenanceInfo: payload.cropMaintenanceInfo ?? null,
        modelInfo: {
          name: 'Pl@ntNet Botanical API',
          version: 'v2/identify/all',
          architecture: 'Pl@ntNet Visual Flora Taxonomy Engine',
          inferenceLatencyMs: payload.responseTimeMs ?? 0,
          repositoryUrl: 'https://my.plantnet.org/',
          license: 'Pl@ntNet API',
        },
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
      if (
        err instanceof DOMException &&
        err.name === 'AbortError' &&
        scanAbortControllerRef.current !== controller
      ) {
        return;
      }
      const isTimeout =
        err instanceof DOMException && err.name === 'AbortError';
      setScanError(
        isTimeout
          ? 'Plant identification request timed out. Your photo is preserved — please click Retry Scan.'
          : 'Could not reach the Pl@ntNet identification backend. Your photo is preserved — please check your connection and click Retry Scan.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (scanAbortControllerRef.current === controller) {
        setIsScanningPlant(false);
      }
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
      {/* Visual Agricultural Hero Banner */}
      <section className="relative overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-forest-900)] text-white shadow-[var(--shadow-md)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={AGRI_IMAGES.heroFarmCanopy}
          alt="Sunlit green Karnataka farmland canopy"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0F3812]/95 via-[#1B5E20]/85 to-black/50" />

        <div className="relative z-10 flex flex-col justify-between gap-6 p-5 sm:p-8 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold tracking-wide text-white backdrop-blur-xs">
              <span>🌱 Ctrl_Agri Visual Farming</span>
              <span>•</span>
              <span>40+ Karnataka Crops</span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              See it. Tap it. Understand it. Do it.
            </h1>

            <p className="text-sm font-medium text-white/90 sm:text-base">
              Snap a leaf photo to identify your plant, check live field weather, and follow simple visual crop care steps.
            </p>

            {/* 3 Visual Steps Strip */}
            <div className="grid grid-cols-3 gap-2 pt-1 sm:max-w-lg">
              <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-white/15 px-2.5 py-2 backdrop-blur-xs">
                <AgriFeatureIcon name="camera" className="h-5 w-5 shrink-0 text-[#FBC02D]" />
                <span className="text-xs font-bold text-white">1. Snap Leaf</span>
              </div>
              <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-white/15 px-2.5 py-2 backdrop-blur-xs">
                <AgriFeatureIcon name="scan-plant" className="h-5 w-5 shrink-0 text-[#81C784]" />
                <span className="text-xs font-bold text-white">2. Plant ID</span>
              </div>
              <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-white/15 px-2.5 py-2 backdrop-blur-xs">
                <AgriFeatureIcon name="crop-health" className="h-5 w-5 shrink-0 text-[#FBC02D]" />
                <span className="text-xs font-bold text-white">3. Crop Care</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row md:flex-col shrink-0">
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-13 gap-2.5 bg-[#FBC02D] text-[#263238] border-transparent font-extrabold hover:bg-[#F9A825] shadow-sm"
            >
              <AgriFeatureIcon name="camera" className="h-5 w-5" />
              <span>Scan My Plant Now</span>
            </Button>

            {isSignedIn ? (
              <Link href="/dashboard" className="w-full">
                <Button
                  variant="outline"
                  className="w-full min-h-12 border-white/40 bg-white/15 text-white hover:bg-white/25"
                >
                  Open Farmer Dashboard
                </Button>
              </Link>
            ) : (
              <div className="flex gap-2">
                <Link href="/create-account" className="flex-1">
                  <Button
                    variant="outline"
                    className="w-full min-h-12 border-white/40 bg-white/15 text-white hover:bg-white/25"
                  >
                    Create Account
                  </Button>
                </Link>
                <Link href="/sign-in" className="flex-1">
                  <Button
                    variant="outline"
                    className="w-full min-h-12 border-white/40 bg-white/10 text-white hover:bg-white/20"
                  >
                    Sign In
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Flagship Visual Plant Scanner connected to Pl@ntNet v2 API */}
      <Card className="border-2 border-[var(--color-leaf-500)]/40 bg-gradient-to-br from-white via-white to-[var(--color-leaf-50)]/60">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="relative hidden h-20 w-20 shrink-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] shadow-xs sm:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={AGRI_IMAGES.plantScannerLeaf}
                alt="Healthy green plant leaf close-up"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/25 text-white">
                <AgriFeatureIcon name="scan-plant" className="h-8 w-8" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="success">No Login Required</StatusBadge>
                <StatusBadge tone="info">Pl@ntNet v2 Botanical Engine</StatusBadge>
              </div>
              <h2 className="text-xl font-extrabold text-[var(--color-ink)]">
                Quick AI Plant Identifier
              </h2>
              <p className="text-sm text-[var(--color-ink-muted)]">
                Tap Camera or Upload to identify any plant leaf, flower, or fruit in seconds.
              </p>
            </div>
          </div>

          {/* Large Touch-Friendly Camera & Upload Buttons */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              capture="environment"
              onChange={handleQuickPlantPhotoChange}
              className="hidden"
              aria-label="Take Photo or Upload Leaf/Plant Image"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              onChange={handleQuickPlantPhotoChange}
              className="hidden"
              aria-label="Upload Plant Image from Gallery"
            />

            <Button
              variant="primary"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanningPlant}
              className="min-h-13 gap-2.5 px-5 text-base font-extrabold shadow-xs"
            >
              <AgriFeatureIcon name="camera" className="h-6 w-6" />
              <span>
                {isScanningPlant
                  ? 'Identifying your plant...'
                  : 'Take Photo'}
              </span>
            </Button>

            <Button
              variant="secondary"
              onClick={() => galleryInputRef.current?.click()}
              disabled={isScanningPlant}
              className="min-h-13 gap-2.5 px-5 text-base font-bold"
            >
              <AgriFeatureIcon name="upload" className="h-6 w-6" />
              <span>Upload Photo</span>
            </Button>

            {pendingScanFileMeta && !isScanningPlant && (
              <Button
                variant="outline"
                onClick={() => void runMicrosoftSpeciesScan(pendingScanFileMeta)}
                className="min-h-13 gap-2"
              >
                <AgriFeatureIcon name="retry" className="h-5 w-5" />
                <span>Re-Scan</span>
              </Button>
            )}
          </div>
        </div>

        {scanError && (
          <div
            role="alert"
            className="mt-4 rounded-[var(--radius-md)] border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AgriFeatureIcon name="warning" className="h-6 w-6 shrink-0 text-[#DC2626]" />
                <p className="font-bold">{scanError}</p>
              </div>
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
                  Try Another Photo
                </Button>
              </div>
            </div>
          </div>
        )}

        {(scanPreviewBase64 || isScanningPlant) && (
          <div className="mt-5 rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)] p-4 sm:p-5">
            <div className="flex flex-col gap-5 md:flex-row md:items-start">
              {scanPreviewBase64 && (
                <div className="space-y-2.5 shrink-0 md:w-56">
                  <div className="relative h-48 w-full overflow-hidden rounded-[var(--radius-lg)] border-2 border-[var(--color-forest-900)]/30 bg-black/5 shadow-xs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={scanPreviewBase64}
                      alt="Uploaded leaf or plant sample preview"
                      className="h-full w-full object-cover"
                    />
                    {isScanningPlant && (
                      <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[var(--color-forest-900)]/15">
                        <div className="animate-scan-sweep h-1.5 w-full bg-[#4CAF50] shadow-[0_0_12px_#4CAF50]" />
                      </div>
                    )}
                  </div>
                  {pendingScanFileMeta && (
                    <Button
                      variant="secondary"
                      className="w-full justify-center text-xs"
                      onClick={() =>
                        void runMicrosoftSpeciesScan(pendingScanFileMeta)
                      }
                      disabled={isScanningPlant}
                    >
                      {isScanningPlant
                        ? 'Identifying your plant...'
                        : 'Re-Run Plant Identification'}
                    </Button>
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-4">
                {isScanningPlant && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs"
                  >
                    <span className="inline-block h-8 w-8 shrink-0 animate-spin rounded-full border-3 border-[var(--color-forest-900)] border-t-transparent" />
                    <div>
                      <p className="text-base font-extrabold text-[var(--color-ink)]">
                        Identifying your plant...
                      </p>
                      <p className="text-xs font-medium text-[var(--color-ink-muted)]">
                        Matching leaf, flower, and fruit features with Pl@ntNet.
                      </p>
                    </div>
                  </div>
                )}

                {!isScanningPlant && scanResult && !scanResult.isPlant && (
                  <div
                    role="alert"
                    className="rounded-[var(--radius-lg)] border-2 border-[#F59E0B] bg-[#FFFBEB] p-4 text-[#92400E]"
                  >
                    <div className="flex items-start gap-3.5">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B45309]"
                      >
                        <AgriFeatureIcon name="warning" className="h-6 w-6" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-2">
                        <h3 className="text-base font-extrabold text-[#78350F]">
                          Plant identification is uncertain. Please capture another photograph showing clear leaves, flowers, or fruits.
                        </h3>
                        <p className="text-xs font-medium text-[#92400E]">
                          {scanResult.statusMessage ||
                            'Move closer to a well-lit leaf or flower and try again.'}
                        </p>
                        <div className="pt-2 flex flex-wrap gap-2.5">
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
                  <div className="space-y-4">
                    {/* Visual Identified Plant Species Card */}
                    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5 shadow-xs space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          {scanResult.matchedCropId ? (
                            <CropPhotoThumb
                              crop={scanResult.matchedCropId}
                              className="h-16 w-16 rounded-[var(--radius-lg)]"
                            />
                          ) : (
                            <CropIllustration
                              crop="tomato"
                              className="h-14 w-14 shrink-0"
                            />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge tone="success">
                                ✓ Plant Identified
                              </StatusBadge>
                              <StatusBadge
                                tone={
                                  scanResult.isSupportedByCtrlAgri
                                    ? 'info'
                                    : 'neutral'
                                }
                              >
                                {scanResult.family
                                  ? `Family: ${scanResult.family}`
                                  : scanResult.cropCategory}
                              </StatusBadge>
                            </div>
                            <h3 className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">
                              {scanResult.commonName}
                            </h3>
                            <p className="text-sm font-medium text-[var(--color-ink-muted)]">
                              {scanResult.kannadaName ? (
                                <span className="font-bold text-[var(--color-forest-900)]">
                                  {scanResult.kannadaName} •{' '}
                                </span>
                              ) : null}
                              <span className="italic font-semibold text-[var(--color-ink)]">
                                {scanResult.scientificName ||
                                  scanResult.botanicalName}
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Visual Confidence Ring */}
                        <div className="flex items-center gap-3">
                          <CircularProgressRing
                            value={
                              scanResult.confidencePct ??
                              Math.round(scanResult.confidenceScore * 100)
                            }
                            max={100}
                            size={64}
                            label={`${(
                              scanResult.confidencePct ??
                              Math.round(scanResult.confidenceScore * 100)
                            ).toFixed(0)}%`}
                            sublabel="Match"
                            tone="green"
                          />
                        </div>
                      </div>

                      {/* Visual Confidence Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-[var(--color-ink-muted)]">
                            Identification Confidence
                          </span>
                          <span className="text-[var(--color-forest-900)]">
                            {(
                              scanResult.confidencePct ??
                              Math.round(scanResult.confidenceScore * 100)
                            ).toFixed(1)}
                            % Confidence
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-leaf-100)]">
                          <div
                            className="h-full rounded-full bg-[var(--color-forest-900)] transition-all duration-300"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(
                                  8,
                                  scanResult.confidencePct ??
                                    Math.round(scanResult.confidenceScore * 100)
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Top Alternative Species as Compact Visual Cards */}
                      {scanResult.topAlternatives &&
                        scanResult.topAlternatives.length > 0 && (
                          <div className="space-y-2 pt-1">
                            <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-ink-muted)]">
                              Top Botanical Matches
                            </p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {scanResult.topAlternatives
                                .slice(0, 4)
                                .map((alt) => (
                                  <div
                                    key={`${alt.classIndex}-${alt.rank}`}
                                    className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2.5 text-xs"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-leaf-100)] font-extrabold text-[var(--color-forest-900)]">
                                        {alt.rank}
                                      </span>
                                      <div className="min-w-0">
                                        <p className="truncate font-bold text-[var(--color-ink)]">
                                          {alt.commonName}
                                        </p>
                                        <p className="truncate text-[11px] italic text-[var(--color-ink-muted)]">
                                          {alt.scientificName}
                                        </p>
                                      </div>
                                    </div>
                                    <span className="shrink-0 rounded-md bg-[var(--color-surface)] px-2 py-1 text-xs font-extrabold text-[var(--color-forest-900)] border border-[var(--color-border)]">
                                      {alt.confidencePct.toFixed(1)}%
                                    </span>
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}

                      {/* Expandable Botanical Details */}
                      <details className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3.5 py-2.5 text-xs">
                        <summary className="cursor-pointer font-bold text-[var(--color-forest-900)]">
                          More botanical details ({scanResult.family} •{' '}
                          {scanResult.modelInfo?.inferenceLatencyMs ?? 0} ms)
                        </summary>
                        <div className="mt-2 space-y-1 text-[var(--color-ink-muted)]">
                          <p className="text-[var(--color-ink)]">
                            {scanResult.shortPlantInfo}
                          </p>
                          <p>
                            Family: <strong>{scanResult.family}</strong> • Genus:{' '}
                            <strong>{scanResult.genus}</strong>
                          </p>
                        </div>
                      </details>
                    </div>

                    {/* Visual Crop Care Cards when supported by Ctrl_Agri */}
                    {scanResult.isSupportedByCtrlAgri &&
                      scanResult.cropMaintenanceInfo && (
                        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5 space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]">
                                <AgriFeatureIcon name="sprout" className="h-6 w-6" />
                              </span>
                              <div>
                                <h4 className="text-base font-extrabold text-[var(--color-ink)]">
                                  {scanResult.cropMaintenanceInfo.cropName} Care Guide
                                </h4>
                                <p className="text-xs text-[var(--color-ink-muted)]">
                                  {scanResult.cropMaintenanceInfo.karnatakaRegions}
                                </p>
                              </div>
                            </div>
                            <Button
                              variant="primary"
                              onClick={handleStartCropCycleFromScan}
                            >
                              Start {scanResult.cropMaintenanceInfo.cropName} Cycle
                            </Button>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
                              <AgriFeatureIcon
                                name="my-crops"
                                className="h-5 w-5 shrink-0 text-[var(--color-forest-900)]"
                              />
                              <div>
                                <p className="font-extrabold text-[var(--color-ink)]">
                                  Season &amp; Days
                                </p>
                                <p className="mt-0.5 font-semibold text-[var(--color-ink-muted)]">
                                  {scanResult.cropMaintenanceInfo.season} •{' '}
                                  {scanResult.cropMaintenanceInfo.cropDurationDays} days
                                </p>
                              </div>
                            </div>

                            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
                              <AgriFeatureIcon
                                name="temperature"
                                className="h-5 w-5 shrink-0 text-[#D97706]"
                              />
                              <div>
                                <p className="font-extrabold text-[var(--color-ink)]">
                                  Soil &amp; Climate
                                </p>
                                <p className="mt-0.5 font-semibold text-[var(--color-ink-muted)]">
                                  {scanResult.cropMaintenanceInfo.optimalTempC}°C • pH{' '}
                                  {scanResult.cropMaintenanceInfo.optimalSoilPh}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
                              <AgriFeatureIcon
                                name="water"
                                className="h-5 w-5 shrink-0 text-[#1E40AF]"
                              />
                              <div>
                                <p className="font-extrabold text-[var(--color-ink)]">
                                  Watering Plan
                                </p>
                                <p className="mt-0.5 font-semibold text-[var(--color-ink-muted)]">
                                  {scanResult.cropMaintenanceInfo.irrigationMethod} (
                                  {scanResult.cropMaintenanceInfo.waterRequirementMm} mm)
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                    {/* Next Action: Separate Crop Health & Leaf Check */}
                    <div className="rounded-[var(--radius-lg)] border border-[var(--color-forest-900)]/30 bg-[var(--color-leaf-50)] p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-3">
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-forest-900)] text-white">
                            <AgriFeatureIcon name="crop-health" className="h-6 w-6" />
                          </span>
                          <div>
                            <h4 className="text-sm font-extrabold text-[var(--color-ink)]">
                              Check Leaf Health &amp; Disease Symptoms
                            </h4>
                            <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)]">
                              Species ID does not assume disease. Run a full leaf health check with live weather risk.
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 shrink-0">
                          <Button
                            variant="primary"
                            onClick={handleSignInForFullReport}
                          >
                            {isSignedIn
                              ? 'Open Leaf Health Scanner'
                              : 'Sign in for Health Check'}
                          </Button>
                          {!isSignedIn && (
                            <Button
                              variant="outline"
                              onClick={handleCreateAccountForFullReport}
                            >
                              Create Account
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            onClick={handleResetQuickScan}
                          >
                            Scan Another
                          </Button>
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

      {/* Visual 40-Crop Karnataka Catalog */}
      <section aria-labelledby="crop-grid-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="crop-grid-heading"
              className="text-lg font-extrabold text-[var(--color-ink)]"
            >
              Tap Your Crop to Start ({filteredCrops.length} of {CROP_CATALOG.length})
            </h2>
            <p className="text-xs font-medium text-[var(--color-ink-muted)]">
              Instant Kannada, English &amp; regional crop search
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Tomato, Paddy, Ragi, Coffee..."
              aria-label="Search 40+ crops"
              className="w-full min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-sm font-medium text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)] focus:border-[var(--color-forest-900)] focus:outline-none focus:ring-2 focus:ring-[var(--color-forest-900)]/20"
            />
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-bold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Visual Category Filter Bar */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: '🌱 All Crops (40)' },
              { id: 'vegetables', label: '🍅 Vegetables & Spices' },
              { id: 'grains', label: '🌾 Grains, Millets & Pulses' },
              { id: 'plantation', label: '☕ Plantation & Cash' },
              { id: 'fruits-flowers', label: '🥭 Fruits & Flowers' },
            ] as const
          ).map((tab) => {
            const active = cropGroup === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCropGroup(tab.id)}
                className={`min-h-10 rounded-[var(--radius-md)] px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                  active
                    ? 'bg-[var(--color-forest-900)] text-white shadow-xs'
                    : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-leaf-50)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {filteredCrops.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <p className="text-base font-bold text-[var(--color-ink)]">
              No crops matched &ldquo;{searchQuery}&rdquo;
            </p>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Try searching by crop name or regional variety (e.g., Byadgi, Paddy, Ragi, Coffee, Mallige, Tur Dal).
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCropGroup('all');
              }}
              className="mt-3 inline-flex min-h-10 items-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] px-4 py-2 text-xs font-bold text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)]"
            >
              Show all {CROP_CATALOG.length} crops
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredCrops.map((crop) => (
              <button
                key={crop.id}
                type="button"
                onClick={() => handleCropCardClick(crop)}
                className="group flex flex-col justify-between gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[var(--color-forest-900)] hover:bg-[var(--color-leaf-50)]/50 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-forest-900)]"
              >
                <div className="flex items-center gap-3">
                  <CropIllustration
                    crop={crop.id}
                    className="h-12 w-12 shrink-0 transition-transform group-hover:scale-105"
                  />
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-extrabold leading-snug text-[var(--color-ink)] group-hover:text-[var(--color-forest-900)]">
                      {crop.label}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] font-semibold text-[var(--color-ink-muted)]">
                      {crop.typicalCycleDays}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-[var(--color-border)]/70 pt-2 text-[11px] font-bold text-[var(--color-forest-900)]">
                  <span className="truncate">{crop.category}</span>
                  <span aria-hidden="true">→</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <Card>
        <CardHeader
          icon={<AgriFeatureIcon name="sprout" className="h-6 w-6" />}
          title="Start Your Visual Farm Dashboard"
          description="Track crop age (DAS), live rain & spray alerts, 6-sample field visits, and simple daily watering & fertilizer tasks."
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
            className="w-full max-w-md rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3.5">
              <CropPhotoThumb
                crop={promptCrop.id}
                className="h-14 w-14 rounded-[var(--radius-md)]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-forest-900)]">
                  Selected Crop
                </p>
                <h3
                  id="auth-prompt-title"
                  className="truncate text-lg font-extrabold text-[var(--color-ink)]"
                >
                  {promptCrop.label}
                </h3>
                <p className="text-xs font-medium text-[var(--color-ink-muted)]">
                  {promptCrop.category} • {promptCrop.typicalCycleDays}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromptCrop(null)}
                aria-label="Close dialog"
                className="rounded-md p-2 text-sm font-bold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-ink)]"
              >
                ✕
              </button>
            </div>

            <p className="mt-3.5 text-sm text-[var(--color-ink-muted)]">
              Create your farm account or sign in to start your{' '}
              <span className="font-bold text-[var(--color-ink)]">
                {promptCrop.label}
              </span>{' '}
              crop cycle.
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
                Sign In
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
