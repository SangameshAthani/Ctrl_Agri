import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';
import * as ort from 'onnxruntime-node';
import sharp from 'sharp';
import {
  getAgronomyRecordsByCrop,
  getCropMetadataById,
  normalizeCropIdentifier,
} from '@/lib/agronomy-dataset';
import { KARNATAKA_CROP_TAXONOMY } from '@/lib/storage/publicScanSession';
import { SUPPORTED_CROPS, type SupportedCrop } from '@/types/crop';

/**
 * Official Microsoft AI for Earth Species Classification Model Metadata
 * Repository: https://github.com/microsoft/SpeciesClassification
 * License: MIT License
 */
export const MICROSOFT_SPECIES_MODEL_INFO = {
  modelName: 'Microsoft AI for Earth Species Classification',
  modelVersion: 'species_classification.2019.12.00',
  architecture:
    'EnsembleAverage (InceptionV4 + SE-ResNeXt101) with internal [-1, 1] normalization & Softmax',
  inputResolution: {
    resizeShortSidePx: 640,
    centerCropSizePx: 560,
    channels: 3,
    tensorFormat: 'NCHW float32 [1, 3, 560, 560] RGB (0..255)',
  },
  repositoryUrl: 'https://github.com/microsoft/SpeciesClassification',
  officialWeightsUrl:
    'https://lilawildlife.blob.core.windows.net/lila-wildlife/models/species_classification/species_classification.2019.12.00.onnx',
  legacyReadmeWeightsUrl:
    'https://lilablobssc.blob.core.windows.net/models/species_classification/species_classification.2019.12.00.onnx',
  license: 'MIT License',
  attribution:
    'Microsoft AI for Earth / LILA.science (https://github.com/microsoft/SpeciesClassification). Pretrained on iNaturalist fine-grained species imagery.',
} as const;

export const UNABLE_TO_IDENTIFY_MESSAGE =
  'Unable to identify this plant confidently. Please upload a clearer photograph.';

export const MAX_SPECIES_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB

const MODEL_IMAGE_SIZE = 560;
const MODEL_RESIZE_SIZE = 640;

/**
 * In a 5,266-class Softmax distribution, uniform probability is ~0.00019 (0.019%).
 * Because the ensemble averages logits across 5,266 fine-grained iNaturalist species,
 * real handheld plant photos typically score between 0.08 (8%) and 0.95 (95%) for top-1.
 */
export const MIN_CONFIDENT_SPECIES_SCORE = 0.08;

export interface SpeciesAlternativePrediction {
  rank: number;
  classIndex: number;
  scientificName: string;
  commonName: string;
  confidence: number;
  confidencePct: number;
  matchedCropId: SupportedCrop | null;
}

export interface SupportedCropMaintenanceInfo {
  cropId: SupportedCrop;
  cropName: string;
  kannadaName: string;
  botanicalName: string;
  cropCategory: string;
  karnatakaRegions: string;
  season: string;
  cropDurationDays: string;
  soilType: string;
  optimalSoilPh: string;
  optimalTempC: string;
  optimalHumidityPct: string;
  irrigationMethod: string;
  waterRequirementMm: string;
  wateringSchedulePlan: string;
  criticalIrrigationStages: string;
  preventiveMaintenanceTips: string[];
}

export interface MicrosoftSpeciesIdentificationResult {
  ok: boolean;
  identified: boolean;
  isPlant: boolean;
  statusMessage: string;
  modelStatus:
    | 'identified-supported-crop'
    | 'identified-genus-crop'
    | 'identified-botanical-species'
    | 'low-confidence'
    | 'non-plant-detected'
    | 'error';
  scientificName: string;
  commonName: string;
  kannadaName: string;
  confidence: number;
  confidencePct: number;
  classIndex: number | null;
  topAlternatives: SpeciesAlternativePrediction[];
  shortPlantInfo: string;
  isSupportedByCtrlAgri: boolean;
  matchedCropId: SupportedCrop | null;
  matchType:
    | 'exact-species'
    | 'genus-relative'
    | 'unsupported-plant'
    | 'unidentified';
  cropMaintenanceInfo: SupportedCropMaintenanceInfo | null;
  diseaseDetectionNotice: string;
  modelInfo: {
    name: string;
    version: string;
    architecture: string;
    inferenceLatencyMs: number;
    repositoryUrl: string;
    license: string;
  };
  analyzedAt: string;
}

interface TaxonomyClassEntry {
  index: number;
  scientificName: string;
  commonName: string;
  genus: string;
}

// Known animal/non-plant indicators in common names or genera from the 5,266 iNaturalist classes
const NON_PLANT_COMMON_KEYWORDS =
  /\b(snake|watersnake|greensnake|kingsnake|rattlesnake|garter|viper|cobra|python|boa|mamba|lizard|gecko|skink|iguana|chameleon|anole|turtle|tortoise|terrapin|frog|toad|salamander|newt|alligator|crocodile|caiman|bird|sparrow|junco|crossbill|warbler|finch|hawk|eagle|owl|falcon|duck|goose|swan|gull|tern|heron|egret|plover|sandpiper|woodpecker|hummingbird|thrush|wren|crow|raven|jay|magpie|starling|swallow|pigeon|dove|parrot|parakeet|pelican|cormorant|marmot|bear|squirrel|chipmunk|mouse|rat|vole|muskrat|beaver|rabbit|hare|deer|elk|moose|antelope|bison|fox|wolf|coyote|lynx|bobcat|cougar|lion|tiger|leopard|jaguar|cheetah|monkey|ape|bat|whale|dolphin|seal|otter|raccoon|skunk|badger|weasel|mink|opossum|armadillo|sloth|beetle|ladybug|butterfly|moth|skipper|dragonfly|damselfly|grasshopper|cricket|katydid|mantis|cockroach|termite|ant|bee|wasp|hornet|bumblebee|fly|mosquito|gnat|midge|cicada|aphid|true bug|stink bug|assassin bug|spider|tarantula|scorpion|tick|mite|harvestman|centipede|millipede|crab|lobster|shrimp|crayfish|barnacle|isopod|snail|slug|clam|mussel|oyster|scallop|squid|octopus|nautilus|cowry|chiton|limpet|nudibranch|fish|salmon|trout|bass|perch|pike|catfish|carp|minnow|shark|ray|eel|starfish|urchin|sea cucumber|jellyfish|anemone|coral|sponge|worm)\b/i;

const KNOWN_ANIMAL_GENERA = new Set([
  'marmota',
  'zonotrichia',
  'olivella',
  'coleomegilla',
  'ursus',
  'ondatra',
  'parasteatoda',
  'nerodia',
  'agalychnis',
  'sceloporus',
  'trimerotropis',
  'sagittarius',
  'junco',
  'neobernaya',
  'loxia',
  'opheodrys',
  'virginia',
  'diadophis',
  'tantilla',
  'thamnophis',
  'crotalus',
  'lampropeltis',
  'pantherophis',
  'pituophis',
  'agkistrodon',
  'coluber',
  'masticophis',
  'heterodon',
  'storeria',
  'regina',
  'farancia',
  'micrurus',
  'canis',
  'vulpes',
  'lynx',
  'puma',
  'odocoileus',
  'cervus',
  'alces',
  'procyon',
  'mephitis',
  'tamias',
  'sciurus',
  'castor',
  'lepus',
  'sylvilagus',
  'anas',
  'anser',
  'branta',
  'ardea',
  'egretta',
  'buteo',
  'accipiter',
  'falco',
  'haliaeetus',
  'pandion',
  'strix',
  'bubo',
  'tyto',
  'melanerpes',
  'picoides',
  'corvus',
  'cyanocitta',
  'turdus',
  'catharus',
  'setophaga',
  'melospiza',
  'passerculus',
  'spizella',
  'pipilo',
  'cardinalis',
  'passerina',
  'icterus',
  'agclaius',
  'sturnella',
  'quiscalus',
  'molothrus',
  'carpodacus',
  'haemorhous',
  'spinus',
  'danaus',
  'papilio',
  'pieris',
  'colias',
  'vanessa',
  'nymphalis',
  'limenitis',
  'celastrina',
  'lycaena',
  'bombus',
  'apis',
  'vespula',
  'polistes',
  'libellula',
  'sympetrum',
  'erythemis',
  'anax',
  'aeshna',
  'argia',
  'enallagma',
  'ischnura',
  'araneus',
  'argiope',
  'latrodectus',
  'phidippus',
  'lycosa',
  'pardosa',
  'dolomedes',
  'rana',
  'lithobates',
  'pseudacris',
  'hyla',
  'anaxyrus',
  'bufo',
  'ambystoma',
  'plethodon',
  'notophthalmus',
  'chrysemys',
  'trachemys',
  'terrapene',
  'chelydra',
  'apalone',
  'anolis',
  'plestiodon',
  'aspidoscelis',
  'phrynosoma',
  'uta',
  'elgaria',
]);

/**
 * Exact species in `species_classification.2019.12.00.classes.txt` that match
 * canonical Ctrl_Agri crops in `Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv`.
 */
const EXACT_SCIENTIFIC_TO_CROP: Record<string, SupportedCrop> = {
  'solanum lycopersicum': 'tomato',
  'capsicum annuum': 'chilli',
  'capsicum frutescens': 'chilli-birds-eye',
  'zea mays': 'maize',
  'mangifera indica': 'mango',
  'cocos nucifera': 'coconut',
  'punica granatum': 'pomegranate',
  'oryza sativa': 'rice',
  'gossypium hirsutum': 'cotton',
  'sorghum bicolor': 'jowar',
  'eleusine coracana': 'ragi',
  'triticum aestivum': 'wheat',
  'triticum durum': 'wheat',
  'saccharum officinarum': 'sugarcane',
  'nicotiana tabacum': 'tobacco',
  'arachis hypogaea': 'groundnut',
  'glycine max': 'soybean',
  'cajanus cajan': 'tur-dal',
  'pisum sativum': 'pea',
  'coffea arabica': 'coffee',
  'coffea canephora': 'coffee',
  'areca catechu': 'arecanut',
  'piper nigrum': 'black-pepper',
  'elettaria cardamomum': 'cardamom',
  'curcuma longa': 'turmeric',
  'zingiber officinale': 'ginger',
  'allium cepa': 'onion',
  'allium sativum': 'garlic',
  'solanum tuberosum': 'potato',
  'ipomoea batatas': 'sweet-potato',
  'solanum melongena': 'brinjal',
  'vitis vinifera': 'grapes',
  'musa acuminata': 'banana',
  'musa paradisiaca': 'banana',
  'rosa hybrida': 'rose',
  'jasminum sambac': 'jasmine',
  'chrysanthemum indicum': 'chrysanthemum',
  'tagetes erecta': 'marigold',
  'gerbera jamesonii': 'gerbera',
};

/**
 * Botanical genus mapping to Ctrl_Agri's 40 Karnataka crops when the 2019
 * Microsoft iNaturalist model matches a congeneric species of the same genus.
 */
const GENUS_TO_CROP: Record<string, SupportedCrop> = {
  solanum: 'tomato',
  capsicum: 'chilli',
  zea: 'maize',
  mangifera: 'mango',
  cocos: 'coconut',
  punica: 'pomegranate',
  rosa: 'rose',
  tagetes: 'marigold',
  vitis: 'grapes',
  allium: 'onion',
  ipomoea: 'sweet-potato',
  sorghum: 'jowar',
  piper: 'black-pepper',
  nicotiana: 'tobacco',
  pisum: 'pea',
  arachis: 'groundnut',
  glycine: 'soybean',
  gossypium: 'cotton',
  oryza: 'rice',
  triticum: 'wheat',
  saccharum: 'sugarcane',
  coffea: 'coffee',
  areca: 'arecanut',
  elettaria: 'cardamom',
  curcuma: 'turmeric',
  zingiber: 'ginger',
  musa: 'banana',
  jasminum: 'jasmine',
  chrysanthemum: 'chrysanthemum',
  gerbera: 'gerbera',
};

let cachedTaxonomyEntries: TaxonomyClassEntry[] | null = null;
let cachedSessionPromise: Promise<ort.InferenceSession> | null = null;
let modelLoadTimestampIso: string | null = null;
let modelLoadDurationMs: number | null = null;
let resolvedModelFilePath: string | null = null;

export function getDefaultModelFilePath(): string {
  if (process.env.SPECIES_CLASSIFICATION_MODEL_PATH?.trim()) {
    return process.env.SPECIES_CLASSIFICATION_MODEL_PATH.trim();
  }
  return '/tmp/species_classification/species_classification.2019.12.00.onnx';
}

export function loadMicrosoftSpeciesTaxonomy(): TaxonomyClassEntry[] {
  if (cachedTaxonomyEntries) {
    return cachedTaxonomyEntries;
  }

  const dataDir = path.join(
    process.cwd(),
    'data',
    'microsoft_species_classification'
  );
  const classesPath = path.join(
    dataDir,
    'species_classification.2019.12.00.classes.txt'
  );
  const commonNamesPath = path.join(
    dataDir,
    'species_classification.2019.12.00.common_names.txt'
  );

  const rawClasses = fs.readFileSync(classesPath, 'utf8').split(/\r?\n/);
  const rawCommonNames = fs.readFileSync(commonNamesPath, 'utf8').split(/\r?\n/);

  const entries: TaxonomyClassEntry[] = [];
  for (let i = 0; i < rawClasses.length; i++) {
    const scientificName = (rawClasses[i] ?? '').trim();
    if (!scientificName) continue;
    const rawCommon = (rawCommonNames[i] ?? '').trim();
    const commonName =
      !rawCommon || rawCommon.toLowerCase() === '#n/a'
        ? scientificName
        : rawCommon
            .split(' ')
            .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
            .join(' ');
    const genus = scientificName.split(' ')[0]?.toLowerCase() ?? '';
    entries.push({
      index: i,
      scientificName,
      commonName,
      genus,
    });
  }

  cachedTaxonomyEntries = entries;
  return entries;
}

export function isLikelyAnimalOrNonPlantTaxon(
  entry: TaxonomyClassEntry
): boolean {
  if (KNOWN_ANIMAL_GENERA.has(entry.genus)) {
    return true;
  }
  if (NON_PLANT_COMMON_KEYWORDS.test(entry.commonName)) {
    return true;
  }
  return false;
}

export function resolveCtrlAgriCropForSpecies(
  scientificName: string,
  commonName: string
): {
  cropId: SupportedCrop | null;
  matchType: 'exact-species' | 'genus-relative' | 'none';
} {
  const lowerSci = scientificName.trim().toLowerCase();
  if (EXACT_SCIENTIFIC_TO_CROP[lowerSci]) {
    return {
      cropId: EXACT_SCIENTIFIC_TO_CROP[lowerSci],
      matchType: 'exact-species',
    };
  }

  const directNorm =
    normalizeCropIdentifier(scientificName) ??
    normalizeCropIdentifier(commonName);
  if (directNorm) {
    return {
      cropId: directNorm,
      matchType: 'exact-species',
    };
  }

  const genus = lowerSci.split(' ')[0] ?? '';
  if (genus && GENUS_TO_CROP[genus]) {
    return {
      cropId: GENUS_TO_CROP[genus],
      matchType: 'genus-relative',
    };
  }

  return {
    cropId: null,
    matchType: 'none',
  };
}

export function buildSupportedCropMaintenanceInfo(
  cropId: SupportedCrop
): SupportedCropMaintenanceInfo | null {
  const meta = getCropMetadataById(cropId);
  const taxonomy = KARNATAKA_CROP_TAXONOMY[cropId];
  const records = getAgronomyRecordsByCrop(cropId);
  const primaryRecord = records[0];
  if (!primaryRecord) return null;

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

/**
 * Ensures the official 410MB Microsoft ONNX model file is available on disk,
 * downloading it once from the official LILA Azure Blob Storage URL if needed.
 */
async function ensureModelWeightsOnDisk(): Promise<string> {
  const targetPath = getDefaultModelFilePath();
  if (fs.existsSync(targetPath)) {
    const stat = fs.statSync(targetPath);
    if (stat.size > 100_000_000) {
      resolvedModelFilePath = targetPath;
      return targetPath;
    }
  }

  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });

  const downloadUrl =
    process.env.SPECIES_CLASSIFICATION_MODEL_URL?.trim() ||
    MICROSOFT_SPECIES_MODEL_INFO.officialWeightsUrl;

  const response = await fetch(downloadUrl);
  if (!response.ok || !response.body) {
    throw new Error(
      `Failed to download Microsoft SpeciesClassification ONNX weights from ${downloadUrl} (HTTP ${response.status})`
    );
  }

  const tempDownloadPath = `${targetPath}.downloading`;
  const fileStream = fs.createWriteStream(tempDownloadPath);
  await finished(
    Readable.fromWeb(response.body as import('node:stream/web').ReadableStream).pipe(
      fileStream
    )
  );
  fs.renameSync(tempDownloadPath, targetPath);
  resolvedModelFilePath = targetPath;
  return targetPath;
}

/**
 * Loads the Microsoft SpeciesClassification ONNX model once into a singleton session.
 */
export async function getOrLoadMicrosoftSpeciesSession(): Promise<ort.InferenceSession> {
  if (!cachedSessionPromise) {
    cachedSessionPromise = (async () => {
      const t0 = Date.now();
      loadMicrosoftSpeciesTaxonomy();
      const modelPath = await ensureModelWeightsOnDisk();
      const session = await ort.InferenceSession.create(modelPath, {
        logSeverityLevel: 3,
      });
      modelLoadDurationMs = Date.now() - t0;
      modelLoadTimestampIso = new Date().toISOString();
      return session;
    })().catch((err) => {
      cachedSessionPromise = null;
      throw err;
    });
  }
  return cachedSessionPromise;
}

export async function getMicrosoftSpeciesServiceHealth(): Promise<{
  ok: boolean;
  status: 'ready' | 'loading' | 'error';
  modelLoaded: boolean;
  modelName: string;
  modelVersion: string;
  modelFilePath: string;
  modelFileExists: boolean;
  modelFileSizeBytes: number;
  numClasses: number;
  loadedAt: string | null;
  loadDurationMs: number | null;
}> {
  const modelPath = getDefaultModelFilePath();
  const exists = fs.existsSync(modelPath);
  const sizeBytes = exists ? fs.statSync(modelPath).size : 0;
  const taxonomy = loadMicrosoftSpeciesTaxonomy();

  let modelLoaded = Boolean(cachedSessionPromise && modelLoadTimestampIso);
  if (!modelLoaded && exists && sizeBytes > 100_000_000) {
    try {
      await getOrLoadMicrosoftSpeciesSession();
      modelLoaded = true;
    } catch {
      modelLoaded = false;
    }
  }

  return {
    ok: modelLoaded && taxonomy.length > 5000,
    status: modelLoaded ? 'ready' : exists ? 'loading' : 'error',
    modelLoaded,
    modelName: MICROSOFT_SPECIES_MODEL_INFO.modelName,
    modelVersion: MICROSOFT_SPECIES_MODEL_INFO.modelVersion,
    modelFilePath: resolvedModelFilePath ?? modelPath,
    modelFileExists: exists,
    modelFileSizeBytes: sizeBytes,
    numClasses: taxonomy.length,
    loadedAt: modelLoadTimestampIso,
    loadDurationMs: modelLoadDurationMs,
  };
}

/**
 * Official image preprocessing from `PyTorchClassification/onnx_test_driver.py`:
 * 1. Decode image and auto-orient via EXIF.
 * 2. Verify valid dimensions (>= 64x64) and compute pixel foliage/color statistics.
 * 3. Resize so the shorter side is `MODEL_RESIZE_SIZE = 640` px (preserving aspect ratio).
 * 4. Center crop `MODEL_IMAGE_SIZE x MODEL_IMAGE_SIZE` (`560 x 560`) RGB.
 * 5. Transpose HWC [560, 560, 3] -> NCHW Float32Array [1, 3, 560, 560] in [0..255].
 *    (Note: `ModelWrapper` inside `species_classification.2019.12.00.onnx` performs
 *     `(x / 255.0 - 0.5) / 0.5` normalization and final `Softmax(dim=1)`).
 */
export async function preprocessImageForMicrosoftOnnx(imageBuffer: Buffer): Promise<{
  nchwFloat32: Float32Array;
  width: number;
  height: number;
  format: string;
  colorStats: {
    meanChroma: number;
    greenDominantRatio: number;
    monochromeDocumentRatio: number;
  };
}> {
  if (!imageBuffer || imageBuffer.length === 0) {
    throw new Error('Empty image buffer provided.');
  }
  if (imageBuffer.length > MAX_SPECIES_IMAGE_BYTES) {
    throw new Error(
      `Image file exceeds the ${Math.round(MAX_SPECIES_IMAGE_BYTES / (1024 * 1024))}MB maximum upload limit.`
    );
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(imageBuffer).metadata();
  } catch {
    throw new Error(
      'Invalid or corrupted image file. Please upload a valid JPEG, PNG, or WebP photograph.'
    );
  }

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  const format = (metadata.format ?? '').toLowerCase();

  if (
    !width ||
    !height ||
    !['jpeg', 'jpg', 'png', 'webp', 'gif', 'tiff', 'avif', 'heif'].includes(
      format
    )
  ) {
    throw new Error(
      'Unsupported image format. Please upload a valid JPEG, PNG, or WebP photograph.'
    );
  }

  if (width < 48 || height < 48) {
    throw new Error(
      'Image resolution is too small (<48px). Please upload a clearer plant photograph.'
    );
  }

  const minSide = Math.min(width, height);
  const resizeW = Math.max(
    MODEL_IMAGE_SIZE,
    Math.round((width * MODEL_RESIZE_SIZE) / minSide)
  );
  const resizeH = Math.max(
    MODEL_IMAGE_SIZE,
    Math.round((height * MODEL_RESIZE_SIZE) / minSide)
  );
  const left = Math.max(0, Math.floor((resizeW - MODEL_IMAGE_SIZE) / 2));
  const top = Math.max(0, Math.floor((resizeH - MODEL_IMAGE_SIZE) / 2));

  const { data } = await sharp(imageBuffer)
    .rotate()
    .resize(resizeW, resizeH, { fit: 'fill' })
    .extract({
      left,
      top,
      width: MODEL_IMAGE_SIZE,
      height: MODEL_IMAGE_SIZE,
    })
    .toColorspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixelCount = MODEL_IMAGE_SIZE * MODEL_IMAGE_SIZE;
  const nchwFloat32 = new Float32Array(3 * pixelCount);

  let chromaSum = 0;
  let greenDominantPixels = 0;
  let monochromePaperOrInkPixels = 0;

  for (let i = 0; i < pixelCount; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];

    nchwFloat32[i] = r;
    nchwFloat32[pixelCount + i] = g;
    nchwFloat32[2 * pixelCount + i] = b;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    chromaSum += chroma;

    if (g > 35 && g >= r * 0.92 && g > b * 1.08 && chroma >= 12) {
      greenDominantPixels += 1;
    }
    if (chroma < 16 && (maxC > 145 || maxC < 70)) {
      monochromePaperOrInkPixels += 1;
    }
  }

  return {
    nchwFloat32,
    width,
    height,
    format,
    colorStats: {
      meanChroma: Number((chromaSum / pixelCount).toFixed(2)),
      greenDominantRatio: Number((greenDominantPixels / pixelCount).toFixed(4)),
      monochromeDocumentRatio: Number(
        (monochromePaperOrInkPixels / pixelCount).toFixed(4)
      ),
    },
  };
}

/**
 * Runs actual Microsoft SpeciesClassification ONNX inference on an image buffer
 * and maps the result to Ctrl_Agri's Karnataka Crop Knowledge Base when supported.
 */
export async function runMicrosoftSpeciesClassification(params: {
  imageBuffer: Buffer;
  topK?: number;
  minConfidence?: number;
}): Promise<MicrosoftSpeciesIdentificationResult> {
  const analyzedAt = new Date().toISOString();
  const topK = Math.max(1, Math.min(10, params.topK ?? 5));
  const minConfidence = params.minConfidence ?? MIN_CONFIDENT_SPECIES_SCORE;

  // If external FastAPI service URL is configured via SPECIES_CLASSIFIER_SERVICE_URL,
  // try proxying to it first before running local in-process ONNX Runtime.
  const externalFastApiUrl = process.env.SPECIES_CLASSIFIER_SERVICE_URL?.trim();
  if (externalFastApiUrl) {
    try {
      const proxyRes = await fetch(
        `${externalFastApiUrl.replace(/\/$/, '')}/api/v1/species/identify`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: params.imageBuffer.toString('base64'),
            topK,
          }),
          signal: AbortSignal.timeout(15_000),
        }
      );
      if (proxyRes.ok) {
        const proxyJson =
          (await proxyRes.json()) as MicrosoftSpeciesIdentificationResult;
        if (proxyJson && typeof proxyJson.ok === 'boolean') {
          return proxyJson;
        }
      }
    } catch {
      // Fallback transparently to local in-process Microsoft ONNX Runtime
    }
  }

  const preprocessed = await preprocessImageForMicrosoftOnnx(params.imageBuffer);
  const taxonomy = loadMicrosoftSpeciesTaxonomy();
  const session = await getOrLoadMicrosoftSpeciesSession();

  const t0 = Date.now();
  const inputTensor = new ort.Tensor(
    'float32',
    preprocessed.nchwFloat32,
    [1, 3, MODEL_IMAGE_SIZE, MODEL_IMAGE_SIZE]
  );
  const inputName = session.inputNames[0] ?? '0';
  const outputName = session.outputNames[0] ?? '2716';
  const outputs = await session.run({ [inputName]: inputTensor });
  const inferenceLatencyMs = Date.now() - t0;

  const probabilities = outputs[outputName]?.data as Float32Array | undefined;
  if (!probabilities || probabilities.length === 0) {
    throw new Error(
      'Microsoft SpeciesClassification ONNX session returned an empty probability tensor.'
    );
  }

  // Sort class indices by descending softmax probability
  const numClasses = Math.min(probabilities.length, taxonomy.length);
  const sortedIndices = Array.from({ length: numClasses }, (_, idx) => idx);
  sortedIndices.sort((a, b) => probabilities[b] - probabilities[a]);

  const topPredictions: Array<{
    entry: TaxonomyClassEntry;
    probability: number;
    isNonPlant: boolean;
    cropResolution: ReturnType<typeof resolveCtrlAgriCropForSpecies>;
  }> = [];

  for (let i = 0; i < Math.min(15, sortedIndices.length); i++) {
    const classIdx = sortedIndices[i];
    const entry = taxonomy[classIdx];
    if (!entry) continue;
    const probability = Number(probabilities[classIdx] ?? 0);
    const isNonPlant = isLikelyAnimalOrNonPlantTaxon(entry);
    const cropResolution = resolveCtrlAgriCropForSpecies(
      entry.scientificName,
      entry.commonName
    );
    topPredictions.push({
      entry,
      probability,
      isNonPlant,
      cropResolution,
    });
  }

  const primary = topPredictions[0];
  const topAlternatives: SpeciesAlternativePrediction[] = topPredictions
    .slice(1, topK)
    .map((item, idx) => ({
      rank: idx + 2,
      classIndex: item.entry.index,
      scientificName: item.entry.scientificName,
      commonName: item.entry.commonName,
      confidence: Number(item.probability.toFixed(4)),
      confidencePct: Number((item.probability * 100).toFixed(2)),
      matchedCropId: item.cropResolution.cropId,
    }));

  // Check for obvious monochrome document / text page or blank uniform image
  const isMonochromeDocumentOrBlank =
    (preprocessed.colorStats.monochromeDocumentRatio >= 0.84 &&
      preprocessed.colorStats.greenDominantRatio < 0.015) ||
    preprocessed.colorStats.meanChroma < 4.5;

  // Check if top predictions are overwhelmingly animals/non-plants
  const top3NonPlantCount = topPredictions
    .slice(0, 3)
    .filter((p) => p.isNonPlant).length;
  const isAnimalOrNonPlant =
    primary.isNonPlant &&
    top3NonPlantCount >= 2 &&
    preprocessed.colorStats.greenDominantRatio < 0.08;

  if (
    !primary ||
    isMonochromeDocumentOrBlank ||
    isAnimalOrNonPlant ||
    primary.probability < minConfidence
  ) {
    return {
      ok: true,
      identified: false,
      isPlant: !isMonochromeDocumentOrBlank && !isAnimalOrNonPlant,
      statusMessage: UNABLE_TO_IDENTIFY_MESSAGE,
      modelStatus:
        isMonochromeDocumentOrBlank || isAnimalOrNonPlant
          ? 'non-plant-detected'
          : 'low-confidence',
      scientificName: primary?.entry.scientificName ?? '',
      commonName: primary?.entry.commonName ?? '',
      kannadaName: '',
      confidence: Number((primary?.probability ?? 0).toFixed(4)),
      confidencePct: Number(((primary?.probability ?? 0) * 100).toFixed(2)),
      classIndex: primary?.entry.index ?? null,
      topAlternatives,
      shortPlantInfo: UNABLE_TO_IDENTIFY_MESSAGE,
      isSupportedByCtrlAgri: false,
      matchedCropId: null,
      matchType: 'unidentified',
      cropMaintenanceInfo: null,
      diseaseDetectionNotice:
        'Species identification could not confidently verify a supported plant in this image. No disease analysis or treatment recommendation has been generated.',
      modelInfo: {
        name: MICROSOFT_SPECIES_MODEL_INFO.modelName,
        version: MICROSOFT_SPECIES_MODEL_INFO.modelVersion,
        architecture: MICROSOFT_SPECIES_MODEL_INFO.architecture,
        inferenceLatencyMs,
        repositoryUrl: MICROSOFT_SPECIES_MODEL_INFO.repositoryUrl,
        license: MICROSOFT_SPECIES_MODEL_INFO.license,
      },
      analyzedAt,
    };
  }

  // Check if the primary prediction or a strong top-3 plant prediction maps to a Ctrl_Agri crop
  let matchedCropId: SupportedCrop | null = primary.cropResolution.cropId;
  let matchType: 'exact-species' | 'genus-relative' | 'unsupported-plant' =
    primary.cropResolution.matchType === 'exact-species'
      ? 'exact-species'
      : primary.cropResolution.matchType === 'genus-relative'
      ? 'genus-relative'
      : 'unsupported-plant';

  if (!matchedCropId) {
    const closeCropCandidate = topPredictions
      .slice(1, 4)
      .find(
        (p) =>
          p.cropResolution.cropId !== null &&
          p.probability >= Math.max(0.05, primary.probability * 0.45)
      );
    if (closeCropCandidate?.cropResolution.cropId) {
      matchedCropId = closeCropCandidate.cropResolution.cropId;
      matchType =
        closeCropCandidate.cropResolution.matchType === 'exact-species'
          ? 'exact-species'
          : 'genus-relative';
    }
  }

  const cropMaintenanceInfo = matchedCropId
    ? buildSupportedCropMaintenanceInfo(matchedCropId)
    : null;

  const isSupportedByCtrlAgri = Boolean(matchedCropId && cropMaintenanceInfo);

  const displayCommonName =
    matchType === 'exact-species' && cropMaintenanceInfo
      ? cropMaintenanceInfo.cropName
      : primary.entry.commonName;

  const displayKannadaName = cropMaintenanceInfo
    ? cropMaintenanceInfo.kannadaName
    : '';

  const shortPlantInfo = isSupportedByCtrlAgri && cropMaintenanceInfo
    ? matchType === 'exact-species'
      ? `${cropMaintenanceInfo.cropName} (${primary.entry.scientificName}) is a supported ${cropMaintenanceInfo.cropCategory.toLowerCase()} crop in Ctrl_Agri, cultivated across ${cropMaintenanceInfo.karnatakaRegions} during ${cropMaintenanceInfo.season} (${cropMaintenanceInfo.cropDurationDays} days cycle).`
      : `Identified ${primary.entry.commonName} (${primary.entry.scientificName}), a botanical relative in the same genus as ${cropMaintenanceInfo.cropName} (${cropMaintenanceInfo.botanicalName}). Connected to Ctrl_Agri's ${cropMaintenanceInfo.cropName} (${cropMaintenanceInfo.cropCategory}) agronomy guidance.`
    : `${primary.entry.commonName} (${primary.entry.scientificName}) was identified by the Microsoft AI for Earth Species Classification model. This species is outside Ctrl_Agri's 40-crop Karnataka agronomic dataset, so crop-specific chemical or fertilizer recommendations are not generated.`;

  return {
    ok: true,
    identified: true,
    isPlant: true,
    statusMessage: isSupportedByCtrlAgri
      ? matchType === 'exact-species'
        ? `Identified ${displayCommonName} (${primary.entry.scientificName}) — Supported Ctrl_Agri Crop`
        : `Identified ${primary.entry.commonName} (${primary.entry.scientificName}) — Connected to ${cropMaintenanceInfo?.cropName} Genus Profile`
      : `Identified ${primary.entry.commonName} (${primary.entry.scientificName}) — Botanical Species Outside 40-Crop Dataset`,
    modelStatus: isSupportedByCtrlAgri
      ? matchType === 'exact-species'
        ? 'identified-supported-crop'
        : 'identified-genus-crop'
      : 'identified-botanical-species',
    scientificName: primary.entry.scientificName,
    commonName: displayCommonName,
    kannadaName: displayKannadaName,
    confidence: Number(primary.probability.toFixed(4)),
    confidencePct: Number((primary.probability * 100).toFixed(2)),
    classIndex: primary.entry.index,
    topAlternatives,
    shortPlantInfo,
    isSupportedByCtrlAgri,
    matchedCropId,
    matchType,
    cropMaintenanceInfo,
    diseaseDetectionNotice:
      'Species identification is NOT disease detection. No disease is assumed from species identification alone. Use the separate Crop Health & Disease Scouting workflow to inspect leaf symptoms.',
    modelInfo: {
      name: MICROSOFT_SPECIES_MODEL_INFO.modelName,
      version: MICROSOFT_SPECIES_MODEL_INFO.modelVersion,
      architecture: MICROSOFT_SPECIES_MODEL_INFO.architecture,
      inferenceLatencyMs,
      repositoryUrl: MICROSOFT_SPECIES_MODEL_INFO.repositoryUrl,
      license: MICROSOFT_SPECIES_MODEL_INFO.license,
    },
    analyzedAt,
  };
}

export function getMicrosoftSpeciesModelCatalogSummary() {
  const taxonomy = loadMicrosoftSpeciesTaxonomy();
  const exactSupportedCrops: Array<{
    cropId: SupportedCrop;
    cropName: string;
    scientificName: string;
    classIndex: number;
  }> = [];

  for (const entry of taxonomy) {
    const lower = entry.scientificName.toLowerCase();
    const cropId = EXACT_SCIENTIFIC_TO_CROP[lower];
    if (cropId) {
      const meta = getCropMetadataById(cropId);
      exactSupportedCrops.push({
        cropId,
        cropName: meta.label,
        scientificName: entry.scientificName,
        classIndex: entry.index,
      });
    }
  }

  return {
    ...MICROSOFT_SPECIES_MODEL_INFO,
    totalClasses: taxonomy.length,
    ctrlAgriCatalogSize: SUPPORTED_CROPS.length,
    exactSpeciesMatchesInModel: exactSupportedCrops,
    genusMappedCropsInModel: Object.entries(GENUS_TO_CROP).map(
      ([genus, cropId]) => ({
        genus,
        cropId,
        cropName: getCropMetadataById(cropId).label,
      })
    ),
    sampleClasses: taxonomy.slice(0, 20).map((e) => ({
      classIndex: e.index,
      scientificName: e.scientificName,
      commonName: e.commonName,
    })),
  };
}
