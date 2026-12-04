import crypto from 'node:crypto';
import sharp, { type Metadata as SharpMetadata } from 'sharp';
import {
  getAgronomyRecordsByCrop,
  getCropMetadataById,
  normalizeCropIdentifier,
} from '@/lib/agronomy-dataset';
import type { SupportedCropMaintenanceInfo } from '@/lib/ml/speciesTypes';
import type {
  PlantNetIdentificationResult,
  PlantNetMatchItem,
  PlantNetOrgan,
} from '@/lib/plantnet/plantnetTypes';
import { KARNATAKA_CROP_TAXONOMY } from '@/lib/storage/publicScanSession';
import type { SupportedCrop } from '@/types/crop';

export const PLANTNET_UNCERTAIN_MESSAGE =
  'Plant identification is uncertain. Please capture another photograph showing clear leaves, flowers, or fruits.';

export const MAX_PLANTNET_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MIN_PLANTNET_CONFIDENT_SCORE = 0.12; // 12% minimum Pl@ntNet score threshold

const EXACT_SCIENTIFIC_TO_CROP: Record<string, SupportedCrop> = {
  'oryza sativa': 'rice',
  'triticum aestivum': 'wheat',
  'triticum durum': 'wheat',
  'zea mays': 'maize',
  'sorghum bicolor': 'jowar',
  'eleusine coracana': 'ragi',
  'cajanus cajan': 'tur-dal',
  'arachis hypogaea': 'groundnut',
  'glycine max': 'soybean',
  'gossypium hirsutum': 'cotton',
  'gossypium herbaceum': 'cotton',
  'gossypium arboreum': 'cotton',
  'gossypium barbadense': 'cotton',
  'saccharum officinarum': 'sugarcane',
  'nicotiana tabacum': 'tobacco',
  'nicotiana rustica': 'tobacco',
  'coffea arabica': 'coffee',
  'coffea canephora': 'coffee',
  'areca catechu': 'arecanut',
  'cocos nucifera': 'coconut',
  'piper nigrum': 'black-pepper',
  'elettaria cardamomum': 'cardamom',
  'curcuma longa': 'turmeric',
  'zingiber officinale': 'ginger',
  'capsicum annuum': 'chilli',
  'capsicum frutescens': 'chilli-birds-eye',
  'capsicum chinense': 'chilli',
  'solanum lycopersicum': 'tomato',
  'lycopersicon esculentum': 'tomato',
  'allium cepa': 'onion',
  'allium sativum': 'garlic',
  'solanum tuberosum': 'potato',
  'ipomoea batatas': 'sweet-potato',
  'solanum melongena': 'brinjal',
  'mangifera indica': 'mango',
  'punica granatum': 'pomegranate',
  'vitis vinifera': 'grapes',
  'musa acuminata': 'banana',
  'musa paradisiaca': 'banana',
  'musa balbisiana': 'banana',
  'rosa chinensis': 'rose',
  'rosa damascena': 'rose',
  'rosa hybrida': 'rose',
  'rosa indica': 'rose',
  'jasminum sambac': 'jasmine',
  'jasminum grandiflorum': 'jasmine',
  'jasminum multiflorum': 'jasmine',
  'chrysanthemum indicum': 'chrysanthemum',
  'chrysanthemum morifolium': 'chrysanthemum',
  'tagetes erecta': 'marigold',
  'tagetes patula': 'marigold',
  'gerbera jamesonii': 'gerbera',
  'pisum sativum': 'pea',
};

const GENUS_TO_CROP: Record<string, SupportedCrop> = {
  oryza: 'rice',
  triticum: 'wheat',
  zea: 'maize',
  sorghum: 'jowar',
  eleusine: 'ragi',
  cajanus: 'tur-dal',
  arachis: 'groundnut',
  glycine: 'soybean',
  gossypium: 'cotton',
  saccharum: 'sugarcane',
  nicotiana: 'tobacco',
  coffea: 'coffee',
  areca: 'arecanut',
  cocos: 'coconut',
  piper: 'black-pepper',
  elettaria: 'cardamom',
  curcuma: 'turmeric',
  zingiber: 'ginger',
  capsicum: 'chilli',
  mangifera: 'mango',
  punica: 'pomegranate',
  vitis: 'grapes',
  musa: 'banana',
  rosa: 'rose',
  jasminum: 'jasmine',
  chrysanthemum: 'chrysanthemum',
  tagetes: 'marigold',
  gerbera: 'gerbera',
  pisum: 'pea',
};

interface PlantNetApiRawResultItem {
  score?: number;
  species?: {
    scientificNameWithoutAuthor?: string;
    scientificNameAuthorship?: string;
    scientificName?: string;
    genus?: {
      scientificNameWithoutAuthor?: string;
      scientificName?: string;
    };
    family?: {
      scientificNameWithoutAuthor?: string;
      scientificName?: string;
    };
    commonNames?: string[];
  };
  gbif?: {
    id?: string | number;
  };
  powo?: {
    id?: string;
  };
}

interface PlantNetApiRawResponse {
  bestMatch?: string;
  results?: PlantNetApiRawResultItem[];
  remainingIdentificationRequests?: number;
  message?: string;
  error?: string;
}

export class PlantNetServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 500, code = 'PLANTNET_ERROR') {
    super(message);
    this.name = 'PlantNetServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

// Lightweight in-memory LRU cache to prevent duplicate API calls for the exact same image
const identificationCache = new Map<
  string,
  { timestamp: number; result: PlantNetIdentificationResult }
>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 100;

export function clearPlantNetCache(): void {
  identificationCache.clear();
}

export function matchSpeciesToCtrlAgriCrop(
  scientificNameWithoutAuthor: string,
  commonNames: string[]
): SupportedCrop | null {
  const lowerSci = scientificNameWithoutAuthor.trim().toLowerCase();
  if (EXACT_SCIENTIFIC_TO_CROP[lowerSci]) {
    return EXACT_SCIENTIFIC_TO_CROP[lowerSci];
  }

  // Check binomial prefix (first 2 words) in case subspecies or varieties are included
  const binomial = lowerSci.split(/\s+/).slice(0, 2).join(' ');
  if (EXACT_SCIENTIFIC_TO_CROP[binomial]) {
    return EXACT_SCIENTIFIC_TO_CROP[binomial];
  }

  for (const name of [scientificNameWithoutAuthor, ...commonNames]) {
    const normalized = normalizeCropIdentifier(name);
    if (normalized) {
      return normalized;
    }
  }

  const genus = lowerSci.split(/\s+/)[0] ?? '';
  if (genus && GENUS_TO_CROP[genus]) {
    return GENUS_TO_CROP[genus];
  }

  return null;
}

export function buildCtrlAgriCropMaintenanceInfo(
  cropId: SupportedCrop
): SupportedCropMaintenanceInfo | null {
  const meta = getCropMetadataById(cropId);
  const taxonomy = KARNATAKA_CROP_TAXONOMY[cropId];
  const records = getAgronomyRecordsByCrop(cropId);
  const primaryRecord = records[0];
  if (!primaryRecord || !meta || !taxonomy) return null;

  const preventiveSet = new Set<string>();
  for (const rec of records) {
    const parts = rec.preventive_measures
      .split(/[;.]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 8);
    for (const part of parts) {
      preventiveSet.add(part);
      if (preventiveSet.size >= 4) break;
    }
    if (preventiveSet.size >= 4) break;
  }

  return {
    cropId,
    cropName: meta.label,
    kannadaName: taxonomy.kannadaName,
    botanicalName: taxonomy.botanicalName,
    cropCategory: primaryRecord.crop_category,
    karnatakaRegions: primaryRecord.karnataka_regions,
    season: primaryRecord.season,
    cropDurationDays: primaryRecord.crop_duration_days,
    soilType: primaryRecord.soil_type,
    optimalSoilPh: primaryRecord.optimal_soil_ph,
    optimalTempC: primaryRecord.optimal_temp_c,
    optimalHumidityPct: primaryRecord.optimal_humidity_pct,
    irrigationMethod: primaryRecord.irrigation_method,
    waterRequirementMm: primaryRecord.water_requirement_mm,
    wateringSchedulePlan: primaryRecord.watering_schedule_plan,
    criticalIrrigationStages: primaryRecord.critical_irrigation_stages,
    preventiveMaintenanceTips: Array.from(preventiveSet),
  };
}

function buildShortPlantDescription(params: {
  commonName: string;
  scientificName: string;
  family: string;
  genus: string;
  cropMaintenance: SupportedCropMaintenanceInfo | null;
}): string {
  const { commonName, scientificName, family, genus, cropMaintenance } = params;
  if (cropMaintenance) {
    return `${commonName} (${scientificName}) is a ${cropMaintenance.cropCategory.toLowerCase()} crop in the ${family || 'plant'} family (${cropMaintenance.kannadaName} in Kannada), widely cultivated across ${cropMaintenance.karnatakaRegions} during ${cropMaintenance.season} season in ${cropMaintenance.soilType} soils (optimal pH ${cropMaintenance.optimalSoilPh}, temperature ${cropMaintenance.optimalTempC}°C).`;
  }
  const familyClause = family ? ` belonging to the ${family} family` : '';
  const genusClause = genus ? ` (genus ${genus})` : '';
  return `${commonName} (${scientificName}) is a botanical species${familyClause}${genusClause} identified via Pl@ntNet visual taxonomy matching.`;
}

/**
 * Validates and compresses/resizes the uploaded image for fast transmission to Pl@ntNet.
 */
export async function validateAndOptimizePlantImage(
  imageBuffer: Buffer
): Promise<{
  optimizedBuffer: Buffer;
  width: number;
  height: number;
  format: string;
}> {
  if (!imageBuffer || imageBuffer.byteLength === 0) {
    throw new PlantNetServiceError(
      'Uploaded image is empty. Please capture or select a valid plant photograph.',
      400,
      'EMPTY_IMAGE'
    );
  }

  if (imageBuffer.byteLength > MAX_PLANTNET_IMAGE_BYTES) {
    throw new PlantNetServiceError(
      'Image file exceeds the 15 MB size limit. Please upload a smaller photograph.',
      400,
      'IMAGE_TOO_LARGE'
    );
  }

  let metadata: SharpMetadata;
  try {
    metadata = await sharp(imageBuffer).metadata();
  } catch {
    throw new PlantNetServiceError(
      'Corrupted or unreadable image file. Please upload a valid JPEG, PNG, or WebP photograph.',
      400,
      'CORRUPTED_IMAGE'
    );
  }

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  const format = (metadata.format ?? '').toLowerCase();

  if (
    !width ||
    !height ||
    !['jpeg', 'jpg', 'png', 'webp', 'heif', 'avif', 'tiff'].includes(format)
  ) {
    throw new PlantNetServiceError(
      'Unsupported image format. Please upload a JPEG, PNG, or WebP plant photograph.',
      400,
      'UNSUPPORTED_FORMAT'
    );
  }

  if (width < 48 || height < 48) {
    throw new PlantNetServiceError(
      'Image resolution is too low (<48px). Please capture a clearer photograph showing leaves, flowers, or fruits.',
      400,
      'IMAGE_TOO_SMALL'
    );
  }

  // Optimize to max 1024px JPEG at quality 82 for fast Pl@ntNet upload while keeping leaf venation crisp
  const optimizedBuffer = await sharp(imageBuffer)
    .rotate()
    .resize({
      width: 1024,
      height: 1024,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();

  return {
    optimizedBuffer,
    width,
    height,
    format,
  };
}

/**
 * Calls the official Pl@ntNet v2 API (`https://my-api.plantnet.org/v2/identify/all`)
 * using the server-side `PLANTNET_API_KEY` environment variable.
 */
export async function identifyPlantWithPlantNet(params: {
  imageBuffer: Buffer;
  organ?: PlantNetOrgan;
  bypassCache?: boolean;
}): Promise<PlantNetIdentificationResult> {
  const startTime = Date.now();
  const organ: PlantNetOrgan = params.organ ?? 'auto';
  const apiKey = process.env.PLANTNET_API_KEY?.trim();

  if (!apiKey) {
    throw new PlantNetServiceError(
      'Pl@ntNet API key is not configured on the server (PLANTNET_API_KEY).',
      503,
      'MISSING_API_KEY'
    );
  }

  // Validate and optimize image first
  const { optimizedBuffer } = await validateAndOptimizePlantImage(
    params.imageBuffer
  );

  // Check SHA-256 fingerprint cache to avoid duplicate network calls for identical uploads
  const imageHash = crypto
    .createHash('sha256')
    .update(params.imageBuffer)
    .update(`:${organ}`)
    .digest('hex');

  if (!params.bypassCache) {
    const cachedEntry = identificationCache.get(imageHash);
    if (cachedEntry && Date.now() - cachedEntry.timestamp < CACHE_TTL_MS) {
      return {
        ...cachedEntry.result,
        responseTimeMs: Math.max(1, Date.now() - startTime),
        cached: true,
      };
    }
  }

  const endpointUrl = `https://my-api.plantnet.org/v2/identify/all?include-related-images=false&no-reject=false&lang=en&api-key=${encodeURIComponent(
    apiKey
  )}`;

  const formData = new FormData();
  const imageBlob = new Blob([new Uint8Array(optimizedBuffer)], {
    type: 'image/jpeg',
  });
  formData.append('images', imageBlob, 'plant.jpg');
  formData.append('organs', organ);

  let response: Response;
  try {
    response = await fetch(endpointUrl, {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === 'TimeoutError' ||
        err.name === 'AbortError' ||
        /timeout|aborted/i.test(err.message));
    if (isTimeout) {
      throw new PlantNetServiceError(
        'Pl@ntNet request timed out. Please check your network connection and try again.',
        504,
        'API_TIMEOUT'
      );
    }
    throw new PlantNetServiceError(
      'Unable to reach the Pl@ntNet identification server. Please check your connection and try again.',
      502,
      'NETWORK_ERROR'
    );
  }

  const responseTimeMs = Math.max(1, Date.now() - startTime);
  const analyzedAt = new Date().toISOString();

  // Pl@ntNet returns HTTP 404 when no plant species matches the image ("Species not found")
  if (response.status === 404) {
    const uncertainResult: PlantNetIdentificationResult = {
      ok: true,
      status: 'uncertain',
      identified: false,
      isUncertain: true,
      message: PLANTNET_UNCERTAIN_MESSAGE,
      commonName: 'Uncertain / Unidentified',
      scientificName: 'No confident botanical match',
      family: 'N/A',
      genus: 'N/A',
      score: 0,
      confidencePct: 0,
      matches: [],
      shortDescription: PLANTNET_UNCERTAIN_MESSAGE,
      matchedCropId: null,
      isSupportedByCtrlAgri: false,
      cropMaintenanceInfo: null,
      organUsed: organ,
      responseTimeMs,
      analyzedAt,
    };
    return uncertainResult;
  }

  if (response.status === 401 || response.status === 403) {
    throw new PlantNetServiceError(
      'Pl@ntNet API authentication failed. Please verify the server PLANTNET_API_KEY configuration.',
      502,
      'INVALID_API_KEY'
    );
  }

  if (response.status === 429) {
    throw new PlantNetServiceError(
      'Pl@ntNet API rate limit or daily quota reached. Please wait a moment and try again.',
      429,
      'RATE_LIMIT_EXCEEDED'
    );
  }

  if (response.status === 400) {
    const uncertainResult: PlantNetIdentificationResult = {
      ok: true,
      status: 'uncertain',
      identified: false,
      isUncertain: true,
      message: PLANTNET_UNCERTAIN_MESSAGE,
      commonName: 'Uncertain / Unidentified',
      scientificName: 'No confident botanical match',
      family: 'N/A',
      genus: 'N/A',
      score: 0,
      confidencePct: 0,
      matches: [],
      shortDescription: PLANTNET_UNCERTAIN_MESSAGE,
      matchedCropId: null,
      isSupportedByCtrlAgri: false,
      cropMaintenanceInfo: null,
      organUsed: organ,
      responseTimeMs,
      analyzedAt,
    };
    return uncertainResult;
  }

  if (!response.ok) {
    throw new PlantNetServiceError(
      `Pl@ntNet API returned an unexpected status (HTTP ${response.status}). Please try again.`,
      502,
      'UPSTREAM_API_ERROR'
    );
  }

  const rawData = (await response.json()) as PlantNetApiRawResponse;
  const rawResults = Array.isArray(rawData.results) ? rawData.results : [];

  const matches: PlantNetMatchItem[] = rawResults.slice(0, 5).map((item, idx) => {
    const score = typeof item.score === 'number' ? item.score : 0;
    const confidencePct = Math.round(score * 1000) / 10;
    const sciWithoutAuthor =
      item.species?.scientificNameWithoutAuthor?.trim() ||
      item.species?.scientificName?.trim() ||
      'Unknown species';
    const sciFull =
      item.species?.scientificName?.trim() || sciWithoutAuthor;
    const commonNames = Array.isArray(item.species?.commonNames)
      ? item.species!.commonNames!.map((n) => n.trim()).filter(Boolean)
      : [];
    const family =
      item.species?.family?.scientificNameWithoutAuthor?.trim() ||
      item.species?.family?.scientificName?.trim() ||
      'Unknown family';
    const genus =
      item.species?.genus?.scientificNameWithoutAuthor?.trim() ||
      item.species?.genus?.scientificName?.trim() ||
      sciWithoutAuthor.split(/\s+/)[0] ||
      'Unknown genus';

    const matchedCropId = matchSpeciesToCtrlAgriCrop(
      sciWithoutAuthor,
      commonNames
    );
    const fallbackCommonName = matchedCropId
      ? getCropMetadataById(matchedCropId)?.label || sciWithoutAuthor
      : sciWithoutAuthor;

    return {
      rank: idx + 1,
      commonName: commonNames[0] || fallbackCommonName,
      commonNames,
      scientificName: sciFull,
      scientificNameWithoutAuthor: sciWithoutAuthor,
      family,
      genus,
      score: Number(score.toFixed(4)),
      confidencePct,
      gbifId: item.gbif?.id ? String(item.gbif.id) : undefined,
      powoId: item.powo?.id ? String(item.powo.id) : undefined,
      matchedCropId,
    };
  });

  const topMatch = matches[0];
  if (!topMatch || topMatch.score < MIN_PLANTNET_CONFIDENT_SCORE) {
    return {
      ok: true,
      status: 'uncertain',
      identified: false,
      isUncertain: true,
      message: PLANTNET_UNCERTAIN_MESSAGE,
      commonName: topMatch?.commonName || 'Uncertain / Low Confidence',
      scientificName:
        topMatch?.scientificNameWithoutAuthor || 'No confident match',
      family: topMatch?.family || 'N/A',
      genus: topMatch?.genus || 'N/A',
      score: topMatch?.score ?? 0,
      confidencePct: topMatch?.confidencePct ?? 0,
      matches,
      shortDescription: PLANTNET_UNCERTAIN_MESSAGE,
      matchedCropId: null,
      isSupportedByCtrlAgri: false,
      cropMaintenanceInfo: null,
      organUsed: organ,
      responseTimeMs,
      analyzedAt,
    };
  }

  const matchedCropId = topMatch.matchedCropId;
  const cropMaintenanceInfo = matchedCropId
    ? buildCtrlAgriCropMaintenanceInfo(matchedCropId)
    : null;
  const shortDescription = buildShortPlantDescription({
    commonName: topMatch.commonName,
    scientificName: topMatch.scientificNameWithoutAuthor,
    family: topMatch.family,
    genus: topMatch.genus,
    cropMaintenance: cropMaintenanceInfo,
  });

  const result: PlantNetIdentificationResult = {
    ok: true,
    status: 'identified',
    identified: true,
    isUncertain: false,
    message: `Identified as ${topMatch.commonName} (${topMatch.scientificNameWithoutAuthor}) with ${topMatch.confidencePct}% confidence.`,
    commonName: topMatch.commonName,
    scientificName: topMatch.scientificNameWithoutAuthor,
    family: topMatch.family,
    genus: topMatch.genus,
    score: topMatch.score,
    confidencePct: topMatch.confidencePct,
    matches,
    shortDescription,
    matchedCropId,
    isSupportedByCtrlAgri: Boolean(matchedCropId && cropMaintenanceInfo),
    cropMaintenanceInfo,
    organUsed: organ,
    responseTimeMs,
    analyzedAt,
  };

  if (identificationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = identificationCache.keys().next().value;
    if (oldestKey) identificationCache.delete(oldestKey);
  }
  identificationCache.set(imageHash, {
    timestamp: Date.now(),
    result,
  });

  return result;
}
