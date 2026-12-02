import { KARNATAKA_AGRONOMY_CSV_RAW } from './agronomy-dataset-raw';
import {
  CROP_CATALOG,
  SUPPORTED_CROPS,
  type AreaUnit,
  type SupportedCrop,
} from '../types/crop';

/**
 * Typed record representing a single row from Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv
 * (72 records total, 26 fields per record).
 */
export interface KarnatakaAgronomyRecord {
  record_id: string;
  crop_name: string;
  crop_category: string;
  karnataka_regions: string;
  season: string;
  crop_duration_days: string;
  soil_type: string;
  optimal_soil_ph: string;
  optimal_temp_c: string;
  optimal_humidity_pct: string;
  disease_name: string;
  pathogen_type: string;
  causal_agent: string;
  affected_plant_parts: string;
  visual_symptoms: string;
  severity_risk_level: string;
  trigger_weather_conditions: string;
  chemical_solution_dosage: string;
  organic_bio_solution: string;
  preventive_measures: string;
  irrigation_method: string;
  water_requirement_mm: string;
  watering_schedule_plan: string;
  critical_irrigation_stages: string;
  disease_watering_adjustment: string;
  npk_fertilizer_guidance: string;
}

export interface RegionalSoilSuitabilityCheck {
  districtProvided: string;
  recommendedRegions: string;
  isDistrictPrimaryMatch: boolean;
  recommendedSeasons: string;
  cropDurationDays: string;
  durationRangeDays: { min: number; max: number; average: number };
  farmerSoilType: string;
  recommendedSoilTypes: string;
  isSoilCompatible: boolean;
  optimalSoilPh: string;
  optimalTempC: string;
  optimalHumidityPct: string;
  suitabilityStatus: 'Optimal Match' | 'Suitable with Management' | 'Requires Soil/Climate Adjustment';
  adjustmentsAndNotes: string[];
}

export interface CultivationMilestone {
  stageName: string;
  startDas: number;
  endDas: number;
  targetDateRange?: string;
  isCriticalIrrigationStage: boolean;
  irrigationFocus: string;
  agronomicTasks: string[];
}

export interface IrrigationBlueprintPlan {
  recommendedMethod: string;
  farmerSelectedMethod?: string;
  waterRequirementMm: string;
  wateringSchedulePlan: string;
  criticalIrrigationStages: string[];
  diseaseWateringAdjustment: string;
  milestones: CultivationMilestone[];
}

export interface NpkSplitDose {
  stageLabel: string;
  timingGuidance: string;
  sharePct: { n: number; p: number; k: number };
  perHectareKg: { n: number; p: number; k: number };
  forFarmAreaKg: { n: number; p: number; k: number };
  commercialBagEstimateForFarm: {
    ureaKg: number;
    dapKg: number;
    mopKg: number;
  };
  applicationInstructions: string;
}

export interface FertilizerNpkBlueprintPlan {
  rawDatasetGuidance: string;
  enteredArea: number;
  enteredAreaUnit: AreaUnit;
  areaInHectares: number;
  areaInAcres: number;
  isPerPlantOrTreeGuidance: boolean;
  perHectareTargetKg: { n: number; p: number; k: number };
  totalForFarmAreaKg: { n: number; p: number; k: number };
  totalCommercialFertilizerForFarmKg: {
    ureaKg: number;
    dapKg: number;
    mopKg: number;
  };
  splitSchedule: NpkSplitDose[];
  micronutrientAndOrganicNotes: string[];
}

export interface DiseaseWatchlistEntry {
  recordId: string;
  diseaseName: string;
  pathogenType: string;
  causalAgent: string;
  affectedPlantParts: string;
  severityRiskLevel: string;
  visualSymptoms: string;
  triggerWeatherConditions: string;
  preventiveMeasures: string;
  organicBioSolution: string;
  chemicalSolutionDosage: string;
  diseaseWateringAdjustment: string;
  liveWeatherMatchRisk?: 'High Active Trigger' | 'Moderate Watch' | 'Low Baseline';
}

export interface ProactivePreventiveTask {
  id: string;
  title: string;
  category: 'Disease Prevention' | 'Critical Irrigation' | 'NPK Split Application' | 'Soil & pH Management';
  recommendedDas: number;
  dueDateIso?: string;
  priority: 'High' | 'Medium' | 'Advisory';
  description: string;
  relatedDiseaseName?: string;
}

export interface CropCultivationBlueprint {
  cropId: SupportedCrop;
  canonicalCropName: string;
  cropCategory: string;
  generatedAtIso: string;
  regionalSuitability: RegionalSoilSuitabilityCheck;
  irrigationPlan: IrrigationBlueprintPlan;
  fertilizerPlan: FertilizerNpkBlueprintPlan;
  diseaseWatchlist: DiseaseWatchlistEntry[];
  proactivePreventiveTasks: ProactivePreventiveTask[];
  bilingualSummary: {
    en: string;
    kn: string;
  };
}

/**
 * RFC-4180 compliant CSV parser for Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv.
 */
export function parseAgronomyCsv(csvText: string): KarnatakaAgronomyRecord[] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const normalized = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const nextCh = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && nextCh === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  if (rows.length < 2) return [];

  const headers = rows[0];
  const records: KarnatakaAgronomyRecord[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.length < headers.length) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c] ?? '';
    }
    records.push(obj as unknown as KarnatakaAgronomyRecord);
  }

  return records;
}

let cachedDatasetRecords: KarnatakaAgronomyRecord[] | null = null;

/**
 * Returns all 72 parsed agronomic records from Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv.
 */
export function getAllKarnatakaAgronomyRecords(): KarnatakaAgronomyRecord[] {
  if (!cachedDatasetRecords) {
    cachedDatasetRecords = parseAgronomyCsv(KARNATAKA_AGRONOMY_CSV_RAW);
  }
  return cachedDatasetRecords;
}

/**
 * Comprehensive alias mapping covering all 42 raw crop_name values in the dataset
 * plus common English, Kannada/transliterated, and botanical synonyms.
 */
const CROP_ALIAS_MAP: Record<string, SupportedCrop> = {
  // Tomato
  tomato: 'tomato',
  tomatoes: 'tomato',
  'solanum lycopersicum': 'tomato',
  tamate: 'tomato',
  // Rice / Paddy
  rice: 'rice',
  'rice (paddy)': 'rice',
  paddy: 'rice',
  oryza: 'rice',
  bhatta: 'rice',
  // Cotton
  cotton: 'cotton',
  'bt cotton': 'cotton',
  gossypium: 'cotton',
  hatti: 'cotton',
  // Maize
  maize: 'maize',
  'maize (corn)': 'maize',
  corn: 'maize',
  'zea mays': 'maize',
  mekkejola: 'maize',
  // Jowar
  jowar: 'jowar',
  'jowar (sorghum)': 'jowar',
  sorghum: 'jowar',
  jola: 'jowar',
  // Ragi
  ragi: 'ragi',
  'ragi (finger millet)': 'ragi',
  'finger millet': 'ragi',
  eleusine: 'ragi',
  // Wheat
  wheat: 'wheat',
  'wheat (durum / bread)': 'wheat',
  'wheat (durum / bread / dicoccum)': 'wheat',
  'durum wheat': 'wheat',
  'bread wheat': 'wheat',
  'dicoccum wheat': 'wheat',
  godhi: 'wheat',
  // Sugarcane
  sugarcane: 'sugarcane',
  'sugar cane': 'sugarcane',
  saccharum: 'sugarcane',
  kabbu: 'sugarcane',
  // Tobacco
  tobacco: 'tobacco',
  'fcv tobacco': 'tobacco',
  nicotiana: 'tobacco',
  hogesoppu: 'tobacco',
  // Groundnut
  groundnut: 'groundnut',
  peanut: 'groundnut',
  'arachis hypogaea': 'groundnut',
  shenga: 'groundnut',
  kadlekai: 'groundnut',
  // Soybean
  soybean: 'soybean',
  soya: 'soybean',
  'soya bean': 'soybean',
  'glycine max': 'soybean',
  // Tur Dal / Red Gram / Pigeon Pea
  'tur-dal': 'tur-dal',
  'tur dal': 'tur-dal',
  'tur dal (red gram)': 'tur-dal',
  'red gram': 'tur-dal',
  'pigeon pea': 'tur-dal',
  pigeonpea: 'tur-dal',
  togari: 'tur-dal',
  // Pea
  pea: 'pea',
  'pea (garden / field pea)': 'pea',
  'garden pea': 'pea',
  'field pea': 'pea',
  'green pea': 'pea',
  batani: 'pea',
  // Coffee
  coffee: 'coffee',
  'coffee (arabica/robusta)': 'coffee',
  'coffee (arabica)': 'coffee',
  'coffee (robusta)': 'coffee',
  'arabica coffee': 'coffee',
  'robusta coffee': 'coffee',
  coffea: 'coffee',
  // Arecanut
  arecanut: 'arecanut',
  'arecanut (betel nut)': 'arecanut',
  'betel nut': 'arecanut',
  areca: 'arecanut',
  adike: 'arecanut',
  supari: 'arecanut',
  // Coconut
  coconut: 'coconut',
  'cocos nucifera': 'coconut',
  thengu: 'coconut',
  // Black Pepper
  'black-pepper': 'black-pepper',
  'black pepper': 'black-pepper',
  pepper: 'black-pepper',
  'piper nigrum': 'black-pepper',
  menasu: 'black-pepper',
  // Cardamom
  cardamom: 'cardamom',
  elaichi: 'cardamom',
  yalakki: 'cardamom',
  elettaria: 'cardamom',
  // Turmeric
  turmeric: 'turmeric',
  'turmeric (haldi)': 'turmeric',
  haldi: 'turmeric',
  arishina: 'turmeric',
  curcuma: 'turmeric',
  // Ginger
  ginger: 'ginger',
  shunti: 'ginger',
  adrak: 'ginger',
  zingiber: 'ginger',
  // Chilli variants
  chilli: 'chilli',
  chili: 'chilli',
  'chilli (byadgi / guntur)': 'chilli',
  'chilli (green / byadgi)': 'chilli',
  'chilli (all varieties)': 'chilli',
  'chilli-byadgi': 'chilli-byadgi',
  'chilli (byadgi / dry red chilli)': 'chilli-byadgi',
  'byadgi chilli': 'chilli-byadgi',
  'byadgi red chilli': 'chilli-byadgi',
  byadgi: 'chilli-byadgi',
  'chilli-green': 'chilli-green',
  'chilli (green / guntur / hybrid chilli)': 'chilli-green',
  'green chilli': 'chilli-green',
  'green chilli (fresh market)': 'chilli-green',
  'chilli-birds-eye': 'chilli-birds-eye',
  "chilli (byadgi / green / bird's eye)": 'chilli-birds-eye',
  "bird's eye chilli (jeerige menasu)": 'chilli-birds-eye',
  'birds eye chilli': 'chilli-birds-eye',
  'jeerige menasu': 'chilli-birds-eye',
  // Capsicum
  capsicum: 'capsicum',
  'capsicum (bell pepper)': 'capsicum',
  'bell pepper': 'capsicum',
  'sweet pepper': 'capsicum',
  'donne menasinakai': 'capsicum',
  // Onion
  onion: 'onion',
  'allium cepa': 'onion',
  eerulli: 'onion',
  // Garlic
  garlic: 'garlic',
  'allium sativum': 'garlic',
  bellulli: 'garlic',
  // Potato
  potato: 'potato',
  'solanum tuberosum': 'potato',
  alugadde: 'potato',
  // Sweet Potato
  'sweet-potato': 'sweet-potato',
  'sweet potato': 'sweet-potato',
  'ipomoea batatas': 'sweet-potato',
  genasu: 'sweet-potato',
  // Sweet Corn
  'sweet-corn': 'sweet-corn',
  'sweet corn': 'sweet-corn',
  // Brinjal
  brinjal: 'brinjal',
  'brinjal (eggplant)': 'brinjal',
  eggplant: 'brinjal',
  aubergine: 'brinjal',
  badanekayi: 'brinjal',
  // Mango
  mango: 'mango',
  'mangifera indica': 'mango',
  mavu: 'mango',
  // Grapes
  grapes: 'grapes',
  grape: 'grapes',
  grapevine: 'grapes',
  'vitis vinifera': 'grapes',
  drakshi: 'grapes',
  // Pomegranate
  pomegranate: 'pomegranate',
  'punica granatum': 'pomegranate',
  dalimbe: 'pomegranate',
  // Banana
  banana: 'banana',
  plantain: 'banana',
  musa: 'banana',
  bale: 'banana',
  // Rose
  rose: 'rose',
  rosa: 'rose',
  gulabi: 'rose',
  // Jasmine
  jasmine: 'jasmine',
  'jasmine (mallige)': 'jasmine',
  mallige: 'jasmine',
  'mysore mallige': 'jasmine',
  'udupi mallige': 'jasmine',
  jasminum: 'jasmine',
  // Chrysanthemum
  chrysanthemum: 'chrysanthemum',
  'chrysanthemum (sevanthi)': 'chrysanthemum',
  sevanthi: 'chrysanthemum',
  // Marigold
  marigold: 'marigold',
  tagetes: 'marigold',
  chendu: 'marigold',
  // Gerbera
  gerbera: 'gerbera',
  'gerbera daisy': 'gerbera',
};

/**
 * Normalizes any crop name, alias, dataset `crop_name`, or user query into a canonical `SupportedCrop` ID.
 */
export function normalizeCropIdentifier(input: string | null | undefined): SupportedCrop | null {
  if (!input) return null;
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');

  if ((SUPPORTED_CROPS as readonly string[]).includes(cleaned)) {
    return cleaned as SupportedCrop;
  }

  if (CROP_ALIAS_MAP[cleaned]) {
    return CROP_ALIAS_MAP[cleaned];
  }

  // Strip parenthetical qualifiers and check again
  const withoutParens = cleaned.replace(/\s*\([^)]*\)\s*/g, '').trim();
  if ((SUPPORTED_CROPS as readonly string[]).includes(withoutParens)) {
    return withoutParens as SupportedCrop;
  }
  if (CROP_ALIAS_MAP[withoutParens]) {
    return CROP_ALIAS_MAP[withoutParens];
  }

  // Substring / fuzzy token check against CROP_CATALOG & aliases
  for (const [alias, canonical] of Object.entries(CROP_ALIAS_MAP)) {
    if (cleaned.includes(alias) && alias.length >= 4) {
      return canonical;
    }
  }

  for (const meta of CROP_CATALOG) {
    if (
      cleaned.includes(meta.label.toLowerCase()) ||
      meta.label.toLowerCase().includes(cleaned)
    ) {
      return meta.id;
    }
  }

  return null;
}

/**
 * Retrieves all dataset records matching a given crop name or canonical ID.
 * Note: For Chilli variants (`chilli`, `chilli-byadgi`, `chilli-green`, `chilli-birds-eye`),
 * returns the specific variety records first, followed by general `Chilli (All Varieties)` / related chilli records.
 */
export function getAgronomyRecordsByCrop(cropQuery: string): KarnatakaAgronomyRecord[] {
  const all = getAllKarnatakaAgronomyRecords();
  const canonical = normalizeCropIdentifier(cropQuery);
  const rawLower = cropQuery.toLowerCase().trim();

  if (!canonical) {
    return all.filter(
      (rec) =>
        rec.crop_name.toLowerCase().includes(rawLower) ||
        rawLower.includes(rec.crop_name.toLowerCase())
    );
  }

  // Special handling for chilli family so both specific variety and general chilli disease records are accessible
  if (canonical.startsWith('chilli')) {
    const exactMatches = all.filter((rec) => {
      const recCanonical = normalizeCropIdentifier(rec.crop_name);
      return recCanonical === canonical;
    });
    const generalChilliMatches = all.filter((rec) => {
      const recCanonical = normalizeCropIdentifier(rec.crop_name);
      return recCanonical && recCanonical.startsWith('chilli') && !exactMatches.includes(rec);
    });
    return [...exactMatches, ...generalChilliMatches];
  }

  // Special handling for coffee (includes Coffee (Arabica/Robusta), Coffee (Arabica), Coffee (Robusta))
  if (canonical === 'coffee') {
    return all.filter((rec) => rec.crop_name.toLowerCase().startsWith('coffee'));
  }

  // Special handling for wheat (includes Wheat (Durum / Bread) and Wheat (Durum / Bread / Dicoccum))
  if (canonical === 'wheat') {
    return all.filter((rec) => rec.crop_name.toLowerCase().startsWith('wheat'));
  }

  return all.filter((rec) => normalizeCropIdentifier(rec.crop_name) === canonical);
}

export function getCropMetadataById(cropId: SupportedCrop) {
  return (
    CROP_CATALOG.find((c) => c.id === cropId) ?? {
      id: cropId,
      label: cropId,
      category: 'Crop',
      typicalCycleDays: '90–120 days',
      karnatakaRegions: 'Karnataka',
    }
  );
}

/**
 * Returns a list of all distinct crops in the dataset with their primary metadata.
 */
export function listAllDatasetCrops(): Array<{
  cropId: SupportedCrop;
  displayName: string;
  category: string;
  karnatakaRegions: string;
  season: string;
  cropDurationDays: string;
  soilType: string;
  optimalSoilPh: string;
  optimalTempC: string;
  optimalHumidityPct: string;
  recordCount: number;
  diseases: string[];
}> {
  const all = getAllKarnatakaAgronomyRecords();
  return SUPPORTED_CROPS.map((cropId) => {
    const records = getAgronomyRecordsByCrop(cropId);
    const primary = records[0] ?? all[0];
    const meta = getCropMetadataById(cropId);
    return {
      cropId,
      displayName: meta.label,
      category: primary?.crop_category ?? meta.category,
      karnatakaRegions: primary?.karnataka_regions ?? meta.karnatakaRegions,
      season: primary?.season ?? 'Kharif / Rabi',
      cropDurationDays: primary?.crop_duration_days ?? `${meta.typicalCycleDays}`,
      soilType: primary?.soil_type ?? 'Well-drained loamy soil',
      optimalSoilPh: primary?.optimal_soil_ph ?? '6.0-7.0',
      optimalTempC: primary?.optimal_temp_c ?? '20-30',
      optimalHumidityPct: primary?.optimal_humidity_pct ?? '60-80%',
      recordCount: records.length,
      diseases: Array.from(new Set(records.map((r) => r.disease_name))),
    };
  });
}

/**
 * Scores and finds the best matching disease record from the dataset for a given crop,
 * symptoms/keywords, and live weather conditions.
 */
export function findBestMatchingDiseaseRecord(params: {
  cropQuery: string;
  symptoms?: string[];
  notesOrFilename?: string;
  liveTempC?: number;
  liveHumidityPct?: number;
}): {
  matchedRecord: KarnatakaAgronomyRecord;
  allCropRecords: KarnatakaAgronomyRecord[];
  canonicalCrop: SupportedCrop;
  matchScore: number;
} {
  const canonicalCrop = normalizeCropIdentifier(params.cropQuery) ?? 'tomato';
  const records = getAgronomyRecordsByCrop(canonicalCrop);
  const all = getAllKarnatakaAgronomyRecords();
  const candidateRecords = records.length > 0 ? records : all.slice(0, 2);

  const searchCorpus = [
    ...(params.symptoms ?? []),
    params.notesOrFilename ?? '',
  ]
    .join(' ')
    .toLowerCase();

  let bestRecord = candidateRecords[0];
  let bestScore = -1;

  for (const rec of candidateRecords) {
    let score = 0;
    const diseaseLower = rec.disease_name.toLowerCase();
    const symptomsLower = rec.visual_symptoms.toLowerCase();
    const partsLower = rec.affected_plant_parts.toLowerCase();
    const pathogenLower = rec.pathogen_type.toLowerCase();

    // Direct disease name match
    const diseaseTokens = diseaseLower
      .replace(/[()/,-]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 4);
    for (const token of diseaseTokens) {
      if (searchCorpus.includes(token)) {
        score += 5;
      }
    }

    // Symptom token overlap
    const symptomTokens = symptomsLower
      .replace(/[.,;()/,-]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 4);
    for (const token of symptomTokens) {
      if (searchCorpus.includes(token)) {
        score += 2;
      }
    }

    // Common symptom category correlations
    if (
      (searchCorpus.includes('curl') ||
        searchCorpus.includes('mosaic') ||
        searchCorpus.includes('whitefly') ||
        searchCorpus.includes('stunted')) &&
      (pathogenLower.includes('viral') ||
        diseaseLower.includes('curl') ||
        diseaseLower.includes('mosaic') ||
        symptomsLower.includes('curl'))
    ) {
      score += 6;
    }

    if (
      (searchCorpus.includes('spot') ||
        searchCorpus.includes('lesion') ||
        searchCorpus.includes('blight') ||
        searchCorpus.includes('rot') ||
        searchCorpus.includes('rust') ||
        searchCorpus.includes('mildew')) &&
      (pathogenLower.includes('fungal') ||
        pathogenLower.includes('oomycete') ||
        diseaseLower.includes('blight') ||
        diseaseLower.includes('rust') ||
        diseaseLower.includes('rot') ||
        diseaseLower.includes('mildew') ||
        diseaseLower.includes('spot'))
    ) {
      score += 4;
    }

    if (
      (searchCorpus.includes('wilt') || searchCorpus.includes('droop')) &&
      (diseaseLower.includes('wilt') || symptomsLower.includes('wilt'))
    ) {
      score += 6;
    }

    if (
      partsLower.includes('leaf') &&
      (searchCorpus.includes('leaf') || searchCorpus.includes('yellow'))
    ) {
      score += 1;
    }

    // Weather correlation bonus
    if (typeof params.liveHumidityPct === 'number') {
      const triggerLower = rec.trigger_weather_conditions.toLowerCase();
      if (
        params.liveHumidityPct >= 80 &&
        (triggerLower.includes('80%') ||
          triggerLower.includes('85%') ||
          triggerLower.includes('90%') ||
          triggerLower.includes('high humidity') ||
          triggerLower.includes('monsoon') ||
          triggerLower.includes('wet'))
      ) {
        score += 3;
      } else if (
        params.liveHumidityPct < 65 &&
        (triggerLower.includes('dry') ||
          triggerLower.includes('warm') ||
          triggerLower.includes('whitefly') ||
          triggerLower.includes('thrips'))
      ) {
        score += 3;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestRecord = rec;
    }
  }

  return {
    matchedRecord: bestRecord,
    allCropRecords: candidateRecords,
    canonicalCrop,
    matchScore: Math.max(0, bestScore),
  };
}

/**
 * Helper to convert area in acres, guntas, or hectares into hectares and acres.
 * (1 hectare = 2.47105 acres; 1 acre = 40 guntas)
 */
export function convertAreaToHectaresAndAcres(
  area: number,
  unit: AreaUnit
): { hectares: number; acres: number } {
  const safeArea = Math.max(0.01, Number.isFinite(area) ? area : 1);
  if (unit === 'hectares') {
    return {
      hectares: Number(safeArea.toFixed(3)),
      acres: Number((safeArea * 2.47105).toFixed(3)),
    };
  }
  if (unit === 'guntas') {
    const acres = safeArea / 40;
    return {
      hectares: Number((acres / 2.47105).toFixed(3)),
      acres: Number(acres.toFixed(3)),
    };
  }
  // default: acres
  return {
    hectares: Number((safeArea / 2.47105).toFixed(3)),
    acres: Number(safeArea.toFixed(3)),
  };
}

/**
 * Parses `crop_duration_days` strings such as "90-120", "110-140", "300-360 (Annual cycle)"
 * into numeric min, max, and average days.
 */
export function parseDurationRangeDays(durationStr: string): {
  min: number;
  max: number;
  average: number;
} {
  const matchRange = durationStr.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (matchRange) {
    const min = parseInt(matchRange[1], 10);
    const max = parseInt(matchRange[2], 10);
    return { min, max, average: Math.round((min + max) / 2) };
  }
  const matchSingle = durationStr.match(/(\d+)/);
  if (matchSingle) {
    const val = parseInt(matchSingle[1], 10);
    return { min: val, max: val, average: val };
  }
  return { min: 90, max: 120, average: 105 };
}

/**
 * Parses `npk_fertilizer_guidance` strings from the Karnataka dataset:
 * Examples:
 * - "120:80:80 kg/ha NPK; avoid excess Nitrogen during active blight; apply extra Potash (K) for disease resistance"
 * - "100:150:150 g NPK/palm/year in two splits (Sept-Oct and May-June) + 12 kg green leaf + 12 kg compost"
 * - "500:300:1000 g NPK/palm/year in 2 splits; apply 50g Borax + 1 kg Magnesium sulphate per palm"
 * - "73:57:73 g NPK/tree/year per year of age (up to 10 years) + 100 kg FYM/tree"
 * - "200:250:400 g NPK/plant/year in 4 splits (60, 120, 180, 240 days); extra K at bunch emergence"
 */
export function parseNpkFertilizerGuidance(
  guidanceStr: string,
  area: number,
  areaUnit: AreaUnit,
  cropId: SupportedCrop
): FertilizerNpkBlueprintPlan {
  const { hectares, acres } = convertAreaToHectaresAndAcres(area, areaUnit);
  const lower = guidanceStr.toLowerCase();

  let nPerHa = 100;
  let pPerHa = 60;
  let kPerHa = 60;
  let isPerPlantOrTreeGuidance = false;

  const perPlantGramMatch = guidanceStr.match(
    /(\d+)\s*g\s*N\s*:\s*(\d+)\s*g\s*P2O5\s*:\s*(\d+)\s*g\s*K2O/i
  );
  const ratioMatch = guidanceStr.match(/(\d+)\s*:\s*(\d+)\s*:\s*(\d+)\s*(kg\/ha|g\b)/i);
  let matchedRawTriple: [string, string, string] | null = null;

  if (perPlantGramMatch) {
    const nVal = parseFloat(perPlantGramMatch[1]);
    const pVal = parseFloat(perPlantGramMatch[2]);
    const kVal = parseFloat(perPlantGramMatch[3]);
    matchedRawTriple = [perPlantGramMatch[1], perPlantGramMatch[2], perPlantGramMatch[3]];
    isPerPlantOrTreeGuidance = true;

    let plantsPerHa = 1100;
    if (cropId === 'coconut') plantsPerHa = 175;
    else if (cropId === 'arecanut') plantsPerHa = 1350;
    else if (cropId === 'mango') plantsPerHa = 100;
    else if (cropId === 'banana') plantsPerHa = 2500;
    else if (cropId === 'pomegranate') plantsPerHa = 740;
    else if (cropId === 'black-pepper') plantsPerHa = 1100;
    else if (cropId === 'jasmine') plantsPerHa = 6400;

    nPerHa = Math.round((nVal * plantsPerHa) / 1000);
    pPerHa = Math.round((pVal * plantsPerHa) / 1000);
    kPerHa = Math.round((kVal * plantsPerHa) / 1000);
  } else if (ratioMatch) {
    const nVal = parseFloat(ratioMatch[1]);
    const pVal = parseFloat(ratioMatch[2]);
    const kVal = parseFloat(ratioMatch[3]);
    matchedRawTriple = [ratioMatch[1], ratioMatch[2], ratioMatch[3]];
    const unitToken = ratioMatch[4].toLowerCase();

    if (unitToken === 'g') {
      isPerPlantOrTreeGuidance = true;
      let plantsPerHa = 1100;
      if (cropId === 'coconut') plantsPerHa = 175;
      else if (cropId === 'arecanut') plantsPerHa = 1350;
      else if (cropId === 'mango') plantsPerHa = 100;
      else if (cropId === 'banana') plantsPerHa = 2500;
      else if (cropId === 'pomegranate') plantsPerHa = 740;
      else if (cropId === 'black-pepper') plantsPerHa = 1100;
      else if (cropId === 'jasmine') plantsPerHa = 6400;

      nPerHa = Math.round((nVal * plantsPerHa) / 1000);
      pPerHa = Math.round((pVal * plantsPerHa) / 1000);
      kPerHa = Math.round((kVal * plantsPerHa) / 1000);
    } else {
      nPerHa = nVal;
      pPerHa = pVal;
      kPerHa = kVal;
    }
  }

  const totalNForFarm = Number((nPerHa * hectares).toFixed(2));
  const totalPForFarm = Number((pPerHa * hectares).toFixed(2));
  const totalKForFarm = Number((kPerHa * hectares).toFixed(2));

  // Commercial fertilizer conversion helper:
  // DAP contains 18% N and 46% P2O5
  // Urea contains 46% N
  // MOP (Muriate of Potash) contains 60% K2O
  const calcCommercialBags = (nKg: number, pKg: number, kKg: number) => {
    const dapKg = Number((pKg / 0.46).toFixed(1));
    const nSuppliedByDap = dapKg * 0.18;
    const remainingN = Math.max(0, nKg - nSuppliedByDap);
    const ureaKg = Number((remainingN / 0.46).toFixed(1));
    const mopKg = Number((kKg / 0.6).toFixed(1));
    return { ureaKg, dapKg, mopKg };
  };

  const totalCommercial = calcCommercialBags(totalNForFarm, totalPForFarm, totalKForFarm);

  // Extract notes after semicolon or "+"
  const noteParts = guidanceStr
    .split(/[;+]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const micronutrientAndOrganicNotes =
    noteParts.length > 1
      ? noteParts.slice(1)
      : [
          'Incorporate well-decomposed Farm Yard Manure (FYM) or Vermicompost prior to basal dose.',
          'Avoid excessive Nitrogen top-dressing during periods of high humidity (>80%) to limit foliar disease susceptibility.',
        ];

  if (isPerPlantOrTreeGuidance && matchedRawTriple) {
    micronutrientAndOrganicNotes.unshift(
      `Per-plant/tree dataset rate (${matchedRawTriple[0]}:${matchedRawTriple[1]}:${matchedRawTriple[2]} g NPK) scaled to per-hectare and your ${area} ${areaUnit} farm area.`
    );
  }

  // Standard agronomic split:
  // Legumes (Tur Dal, Soybean, Groundnut, Pea) apply higher basal N share (50:100:50 basal, 25:0:25 vegetative, 25:0:25 flowering)
  const isLegume = ['tur-dal', 'soybean', 'groundnut', 'pea'].includes(cropId);

  const splitsSpec = isLegume
    ? [
        {
          stageLabel: '1. Basal Dose (At Sowing / Planting)',
          timingGuidance: 'Day 0 (Incorporate in furrow before sowing with FYM & Rhizobium)',
          sharePct: { n: 50, p: 100, k: 50 },
          instructions:
            'Apply 100% Phosphorus, 50% starter Nitrogen, and 50% Potash in seed furrows at sowing.',
        },
        {
          stageLabel: '2. Vegetative / Branching Top-Dress',
          timingGuidance: '25–30 Days After Sowing (After first weeding & moisture check)',
          sharePct: { n: 25, p: 0, k: 25 },
          instructions:
            'Band-place along rows with adequate soil moisture to boost branching and nodulation.',
        },
        {
          stageLabel: '3. Pre-Flowering & Pod Initiation Split',
          timingGuidance: '45–55 Days After Sowing (Flower bud & early pod stage)',
          sharePct: { n: 25, p: 0, k: 25 },
          instructions:
            'Apply remaining Potash and Nitrogen supplement (or foliar 19:19:19 / micronutrient spray) for bold seed filling.',
        },
      ]
    : [
        {
          stageLabel: '1. Basal Dose (At Sowing / Transplanting)',
          timingGuidance: 'Day 0 (At final land preparation / planting)',
          sharePct: { n: 40, p: 100, k: 50 },
          instructions:
            'Incorporate full Phosphorus (100% P), 40% Nitrogen, and 50% Potash into root zone along with organic compost/FYM.',
        },
        {
          stageLabel: '2. Active Vegetative / Tillering Split',
          timingGuidance: '25–35 Days After Sowing (Active vegetative growth)',
          sharePct: { n: 35, p: 0, k: 25 },
          instructions:
            'Top-dress 35% Nitrogen and 25% Potash after weeding when soil has sufficient moisture; pause Nitrogen if active foliar blight is observed.',
        },
        {
          stageLabel: '3. Flowering / Fruiting / Panicle Split',
          timingGuidance: '50–65 Days After Sowing (Flowering & fruit/grain development)',
          sharePct: { n: 25, p: 0, k: 25 },
          instructions:
            'Apply final 25% Nitrogen and 25% Potash to boost fruit size, grain weight, and natural potassium-mediated disease resistance.',
        },
      ];

  const splitSchedule: NpkSplitDose[] = splitsSpec.map((spec) => {
    const perHaN = Number(((nPerHa * spec.sharePct.n) / 100).toFixed(1));
    const perHaP = Number(((pPerHa * spec.sharePct.p) / 100).toFixed(1));
    const perHaK = Number(((kPerHa * spec.sharePct.k) / 100).toFixed(1));

    const farmN = Number(((totalNForFarm * spec.sharePct.n) / 100).toFixed(2));
    const farmP = Number(((totalPForFarm * spec.sharePct.p) / 100).toFixed(2));
    const farmK = Number(((totalKForFarm * spec.sharePct.k) / 100).toFixed(2));

    return {
      stageLabel: spec.stageLabel,
      timingGuidance: spec.timingGuidance,
      sharePct: spec.sharePct,
      perHectareKg: { n: perHaN, p: perHaP, k: perHaK },
      forFarmAreaKg: { n: farmN, p: farmP, k: farmK },
      commercialBagEstimateForFarm: calcCommercialBags(farmN, farmP, farmK),
      applicationInstructions: spec.instructions,
    };
  });

  // Check if dataset guidance mentions extra micronutrients (Zinc, Boron, Gypsum, Sulphur, Potash)
  if (lower.includes('znso4') || lower.includes('zinc')) {
    micronutrientAndOrganicNotes.push(
      `Zinc Supplement Recommended: Apply Zinc Sulphate (ZnSO4) scaled to your ${acres} acre (${hectares} ha) plot as specified in dataset guidance.`
    );
  }
  if (lower.includes('boron') || lower.includes('borax')) {
    micronutrientAndOrganicNotes.push(
      'Boron Micronutrient Note: Ensure foliar or basal Boron/Borax application to prevent flower drop and fruit cracking.'
    );
  }

  return {
    rawDatasetGuidance: guidanceStr,
    enteredArea: area,
    enteredAreaUnit: areaUnit,
    areaInHectares: hectares,
    areaInAcres: acres,
    isPerPlantOrTreeGuidance,
    perHectareTargetKg: { n: nPerHa, p: pPerHa, k: kPerHa },
    totalForFarmAreaKg: { n: totalNForFarm, p: totalPForFarm, k: totalKForFarm },
    totalCommercialFertilizerForFarmKg: totalCommercial,
    splitSchedule,
    micronutrientAndOrganicNotes,
  };
}

function addDaysToIsoDate(sowingDateIso: string | undefined, daysToAdd: number): string | undefined {
  if (!sowingDateIso) return undefined;
  const parsed = new Date(sowingDateIso);
  if (Number.isNaN(parsed.getTime())) return undefined;
  const target = new Date(parsed.getTime() + daysToAdd * 86_400_000);
  return target.toISOString().split('T')[0];
}

/**
 * Generates a complete, dataset-grounded Farm & Crop Cultivation Blueprint
 * when a farmer adds or views a crop cycle.
 */
export function buildCropCultivationBlueprint(params: {
  crop: SupportedCrop | string;
  district?: string;
  soilType?: string;
  irrigationMethod?: string;
  sowingDate?: string;
  area: number;
  areaUnit: AreaUnit;
  liveTempC?: number;
  liveHumidityPct?: number;
}): CropCultivationBlueprint {
  const canonicalCrop = normalizeCropIdentifier(params.crop) ?? 'tomato';
  const records = getAgronomyRecordsByCrop(canonicalCrop);
  const all = getAllKarnatakaAgronomyRecords();
  const primary = records[0] ?? all[0];
  const meta = getCropMetadataById(canonicalCrop);

  const durationRange = parseDurationRangeDays(primary.crop_duration_days);

  // 1. Regional & Soil Suitability Check
  const districtClean = (params.district || 'Karnataka').trim();
  const recRegionsLower = primary.karnataka_regions.toLowerCase();
  const districtTokens = districtClean
    .toLowerCase()
    .split(/[\s,/-]+/)
    .filter((t) => t.length >= 3);

  const isDistrictPrimaryMatch =
    districtTokens.length === 0 ||
    districtTokens.some((tok) => recRegionsLower.includes(tok)) ||
    recRegionsLower.includes('all districts') ||
    recRegionsLower.includes('karnataka');

  const farmerSoilClean = (params.soilType || primary.soil_type).trim();
  const recSoilLower = primary.soil_type.toLowerCase();
  const soilTokens = farmerSoilClean
    .toLowerCase()
    .split(/[\s,/-]+/)
    .filter((t) => t.length >= 3 && t !== 'soil');
  const isSoilCompatible =
    soilTokens.length === 0 ||
    soilTokens.some((tok) => recSoilLower.includes(tok)) ||
    recSoilLower.includes('loam');

  const adjustmentsAndNotes: string[] = [];
  if (isDistrictPrimaryMatch) {
    adjustmentsAndNotes.push(
      `${districtClean} aligns with primary Karnataka growing belt (${primary.karnataka_regions}) for ${meta.label}.`
    );
  } else {
    adjustmentsAndNotes.push(
      `Primary Karnataka belt for ${meta.label} is ${primary.karnataka_regions}. In ${districtClean}, monitor microclimate humidity (${primary.optimal_humidity_pct}) and irrigation timing closely.`
    );
  }

  if (isSoilCompatible) {
    adjustmentsAndNotes.push(
      `Soil type (${farmerSoilClean}) matches recommended profile (${primary.soil_type}). Maintain target soil pH between ${primary.optimal_soil_ph}.`
    );
  } else {
    adjustmentsAndNotes.push(
      `Your selected soil (${farmerSoilClean}) differs from the ideal ${primary.soil_type}. Improve drainage with raised beds and enrich with 10–15 t/ha well-decomposed FYM to maintain optimal pH (${primary.optimal_soil_ph}).`
    );
  }

  if (typeof params.liveTempC === 'number' || typeof params.liveHumidityPct === 'number') {
    adjustmentsAndNotes.push(
      `Optimal climate envelope: Temperature ${primary.optimal_temp_c}°C and Relative Humidity ${primary.optimal_humidity_pct}. Current field telemetry: ${
        typeof params.liveTempC === 'number' ? `${params.liveTempC}°C` : 'N/A'
      }, ${typeof params.liveHumidityPct === 'number' ? `${params.liveHumidityPct}% RH` : 'N/A'}.`
    );
  } else {
    adjustmentsAndNotes.push(
      `Maintain crop microclimate near ${primary.optimal_temp_c}°C and ${primary.optimal_humidity_pct} relative humidity during active growth (${primary.season} season).`
    );
  }

  const suitabilityStatus: RegionalSoilSuitabilityCheck['suitabilityStatus'] =
    isDistrictPrimaryMatch && isSoilCompatible
      ? 'Optimal Match'
      : isDistrictPrimaryMatch || isSoilCompatible
      ? 'Suitable with Management'
      : 'Requires Soil/Climate Adjustment';

  const regionalSuitability: RegionalSoilSuitabilityCheck = {
    districtProvided: districtClean,
    recommendedRegions: primary.karnataka_regions,
    isDistrictPrimaryMatch,
    recommendedSeasons: primary.season,
    cropDurationDays: primary.crop_duration_days,
    durationRangeDays: durationRange,
    farmerSoilType: farmerSoilClean,
    recommendedSoilTypes: primary.soil_type,
    isSoilCompatible,
    optimalSoilPh: primary.optimal_soil_ph,
    optimalTempC: primary.optimal_temp_c,
    optimalHumidityPct: primary.optimal_humidity_pct,
    suitabilityStatus,
    adjustmentsAndNotes,
  };

  // 2. Complete Cultivation & Irrigation Schedule
  const criticalStagesList = primary.critical_irrigation_stages
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const totalDays = durationRange.average;
  const stage1End = Math.max(15, Math.round(totalDays * 0.2));
  const stage2End = Math.max(stage1End + 15, Math.round(totalDays * 0.5));
  const stage3End = Math.max(stage2End + 15, Math.round(totalDays * 0.8));

  const formatDateRange = (startDas: number, endDas: number) => {
    const startIso = addDaysToIsoDate(params.sowingDate, startDas);
    const endIso = addDaysToIsoDate(params.sowingDate, endDas);
    return startIso && endIso ? `${startIso} to ${endIso}` : `DAS ${startDas}–${endDas}`;
  };

  const milestones: CultivationMilestone[] = [
    {
      stageName: 'Stage 1: Establishment & Early Root Growth',
      startDas: 0,
      endDas: stage1End,
      targetDateRange: formatDateRange(0, stage1End),
      isCriticalIrrigationStage: true,
      irrigationFocus: `Light, uniform establishment moisture via ${primary.irrigation_method}. Avoid waterlogging around crown/collar.`,
      agronomicTasks: [
        `Apply Basal NPK dose & organic compost/FYM at sowing/planting (target soil pH ${primary.optimal_soil_ph}).`,
        `Seed/seedling prophylaxis: ${primary.organic_bio_solution.split(';')[0] || 'Trichoderma / Pseudomonas biological treatment'}.`,
      ],
    },
    {
      stageName: 'Stage 2: Active Vegetative / Canopy / Tillering',
      startDas: stage1End + 1,
      endDas: stage2End,
      targetDateRange: formatDateRange(stage1End + 1, stage2End),
      isCriticalIrrigationStage: criticalStagesList.some((s) =>
        /vegetative|branch|tiller|runner|vine|canopy/i.test(s)
      ),
      irrigationFocus: `${primary.watering_schedule_plan}. Critical focus: ${
        criticalStagesList[0] ?? 'Active vegetative growth'
      }.`,
      agronomicTasks: [
        'Apply Vegetative Top-Dress NPK split after weeding and soil moisture check.',
        `Weekly canopy scouting for ${records.map((r) => r.disease_name).join(' & ')}.`,
      ],
    },
    {
      stageName: 'Stage 3: Flowering, Pegging, Panicle & Fruit/Pod Set',
      startDas: stage2End + 1,
      endDas: stage3End,
      targetDateRange: formatDateRange(stage2End + 1, stage3End),
      isCriticalIrrigationStage: true,
      irrigationFocus: `HIGH PRIORITY CRITICAL STAGE (${criticalStagesList.join(', ')}). Maintain consistent root-zone moisture; ${primary.disease_watering_adjustment}.`,
      agronomicTasks: [
        'Apply Flowering / Potash-boost NPK split to maximize fruit/grain set and disease resistance.',
        `Weather-triggered preventive protection: ${primary.preventive_measures}.`,
      ],
    },
    {
      stageName: 'Stage 4: Maturity, Ripening & Harvest Preparation',
      startDas: stage3End + 1,
      endDas: totalDays,
      targetDateRange: formatDateRange(stage3End + 1, totalDays),
      isCriticalIrrigationStage: false,
      irrigationFocus: `Gradually regulate watering toward harvest as per schedule (${primary.water_requirement_mm} mm total cycle requirement).`,
      agronomicTasks: [
        'Observe pre-harvest waiting periods for any foliar sprays and maintain field sanitation.',
        'Remove crop residues post-harvest to break pathogen carryover for next season.',
      ],
    },
  ];

  const irrigationPlan: IrrigationBlueprintPlan = {
    recommendedMethod: primary.irrigation_method,
    farmerSelectedMethod: params.irrigationMethod,
    waterRequirementMm: primary.water_requirement_mm,
    wateringSchedulePlan: primary.watering_schedule_plan,
    criticalIrrigationStages: criticalStagesList,
    diseaseWateringAdjustment: primary.disease_watering_adjustment,
    milestones,
  };

  // 3. Exact Fertilizer & NPK Schedule Scaled to Farm Acreage
  const recordWithNumericNpk =
    records.find((r) =>
      /(\d+)\s*(?:g\s*N)?\s*:\s*(\d+)/i.test(r.npk_fertilizer_guidance)
    ) ?? primary;
  const fertilizerPlan = parseNpkFertilizerGuidance(
    recordWithNumericNpk.npk_fertilizer_guidance,
    params.area,
    params.areaUnit,
    canonicalCrop
  );

  // 4. Proactive Disease & Weather Watchlist
  const diseaseWatchlist: DiseaseWatchlistEntry[] = records.map((rec) => {
    let liveRisk: DiseaseWatchlistEntry['liveWeatherMatchRisk'] = 'Moderate Watch';
    if (typeof params.liveHumidityPct === 'number') {
      const trig = rec.trigger_weather_conditions.toLowerCase();
      if (
        params.liveHumidityPct >= 80 &&
        (trig.includes('80%') ||
          trig.includes('85%') ||
          trig.includes('90%') ||
          trig.includes('high humidity') ||
          trig.includes('monsoon'))
      ) {
        liveRisk = 'High Active Trigger';
      } else if (
        params.liveHumidityPct < 65 &&
        (trig.includes('dry') || trig.includes('warm') || trig.includes('whitefly'))
      ) {
        liveRisk = 'High Active Trigger';
      }
    }

    return {
      recordId: rec.record_id,
      diseaseName: rec.disease_name,
      pathogenType: rec.pathogen_type,
      causalAgent: rec.causal_agent,
      affectedPlantParts: rec.affected_plant_parts,
      severityRiskLevel: rec.severity_risk_level,
      visualSymptoms: rec.visual_symptoms,
      triggerWeatherConditions: rec.trigger_weather_conditions,
      preventiveMeasures: rec.preventive_measures,
      organicBioSolution: rec.organic_bio_solution,
      chemicalSolutionDosage: rec.chemical_solution_dosage,
      diseaseWateringAdjustment: rec.disease_watering_adjustment,
      liveWeatherMatchRisk: liveRisk,
    };
  });

  // 5. Proactive Scheduled Tasks for Maintenance Plan & Alerts
  const proactivePreventiveTasks: ProactivePreventiveTask[] = [
    {
      id: `task-basal-${canonicalCrop}`,
      title: `Basal NPK Application (${fertilizerPlan.splitSchedule[0]?.forFarmAreaKg.n ?? 0}N : ${fertilizerPlan.splitSchedule[0]?.forFarmAreaKg.p ?? 0}P : ${fertilizerPlan.splitSchedule[0]?.forFarmAreaKg.k ?? 0}K kg for ${params.area} ${params.areaUnit})`,
      category: 'NPK Split Application',
      recommendedDas: 0,
      dueDateIso: addDaysToIsoDate(params.sowingDate, 0),
      priority: 'High',
      description: `${fertilizerPlan.splitSchedule[0]?.applicationInstructions ?? ''} Commercial equivalent: ~${fertilizerPlan.splitSchedule[0]?.commercialBagEstimateForFarm.dapKg ?? 0} kg DAP, ~${fertilizerPlan.splitSchedule[0]?.commercialBagEstimateForFarm.ureaKg ?? 0} kg Urea, ~${fertilizerPlan.splitSchedule[0]?.commercialBagEstimateForFarm.mopKg ?? 0} kg MOP.`,
    },
    ...records.map((rec, idx) => {
      const targetDas = idx === 0 ? 20 : 40;
      return {
        id: `task-prev-${rec.record_id}`,
        title: `Proactive Prevention: ${rec.disease_name} (${rec.pathogen_type})`,
        category: 'Disease Prevention' as const,
        recommendedDas: targetDas,
        dueDateIso: addDaysToIsoDate(params.sowingDate, targetDas),
        priority: rec.severity_risk_level.toLowerCase().includes('high') ||
          rec.severity_risk_level.toLowerCase().includes('critical')
          ? ('High' as const)
          : ('Medium' as const),
        description: `Trigger watch: ${rec.trigger_weather_conditions}. Preventive action: ${rec.preventive_measures}. Organic bio-shield: ${rec.organic_bio_solution}. Watering rule: ${rec.disease_watering_adjustment}.`,
        relatedDiseaseName: rec.disease_name,
      };
    }),
    {
      id: `task-veg-npk-${canonicalCrop}`,
      title: `Vegetative Top-Dress NPK (${fertilizerPlan.splitSchedule[1]?.forFarmAreaKg.n ?? 0}N : ${fertilizerPlan.splitSchedule[1]?.forFarmAreaKg.p ?? 0}P : ${fertilizerPlan.splitSchedule[1]?.forFarmAreaKg.k ?? 0}K kg)`,
      category: 'NPK Split Application',
      recommendedDas: 30,
      dueDateIso: addDaysToIsoDate(params.sowingDate, 30),
      priority: 'High',
      description: `${fertilizerPlan.splitSchedule[1]?.applicationInstructions ?? ''}`,
    },
    {
      id: `task-irrig-${canonicalCrop}`,
      title: `Critical Irrigation Stage Check: ${criticalStagesList.join(', ')}`,
      category: 'Critical Irrigation',
      recommendedDas: stage2End,
      dueDateIso: addDaysToIsoDate(params.sowingDate, stage2End),
      priority: 'High',
      description: `Method: ${primary.irrigation_method} (${primary.water_requirement_mm} mm cycle requirement). Plan: ${primary.watering_schedule_plan}. Disease watering safeguard: ${primary.disease_watering_adjustment}.`,
    },
    {
      id: `task-flw-npk-${canonicalCrop}`,
      title: `Flowering / Fruiting NPK Split (${fertilizerPlan.splitSchedule[2]?.forFarmAreaKg.n ?? 0}N : ${fertilizerPlan.splitSchedule[2]?.forFarmAreaKg.p ?? 0}P : ${fertilizerPlan.splitSchedule[2]?.forFarmAreaKg.k ?? 0}K kg)`,
      category: 'NPK Split Application',
      recommendedDas: 55,
      dueDateIso: addDaysToIsoDate(params.sowingDate, 55),
      priority: 'Medium',
      description: `${fertilizerPlan.splitSchedule[2]?.applicationInstructions ?? ''}`,
    },
  ];

  const bilingualSummary = {
    en: `${meta.label} (${primary.crop_category}) blueprint for ${districtClean} (${params.area} ${params.areaUnit} / ${fertilizerPlan.areaInHectares} ha): Recommended in ${primary.karnataka_regions} during ${primary.season} (${primary.crop_duration_days} days) on ${primary.soil_type} (pH ${primary.optimal_soil_ph}). Total farm NPK target is ${fertilizerPlan.totalForFarmAreaKg.n}:${fertilizerPlan.totalForFarmAreaKg.p}:${fertilizerPlan.totalForFarmAreaKg.k} kg N:P:K across 3 splits, with ${primary.irrigation_method} (${primary.water_requirement_mm} mm) and proactive protection against ${records.map((r) => r.disease_name).join(' and ')}.`,
    kn: `ಕರ್ನಾಟಕ ಕೃಷಿ ನೀಲನಕ್ಷೆ - ${meta.label} (${districtClean}, ${params.area} ${params.areaUnit}): ಶಿಫಾರಸು ಮಾಡಿದ ಪ್ರದೇಶಗಳು: ${primary.karnataka_regions} (${primary.season}, ${primary.crop_duration_days} ದಿನಗಳು). ಮಣ್ಣು: ${primary.soil_type} (pH ${primary.optimal_soil_ph}). ನಿಮ್ಮ ಜಮೀನಿಗೆ ಒಟ್ಟು ರಸಗೊಬ್ಬರ ಪ್ರಮಾಣ: ${fertilizerPlan.totalForFarmAreaKg.n} kg N : ${fertilizerPlan.totalForFarmAreaKg.p} kg P : ${fertilizerPlan.totalForFarmAreaKg.k} kg K (3 ಕಂತುಗಳಲ್ಲಿ). ನೀರಾವರಿ: ${primary.irrigation_method} (${primary.water_requirement_mm} mm). ಪ್ರಮುಖ ರೋಗ ನಿಗಾ: ${records.map((r) => r.disease_name).join(' ಮತ್ತು ')}.`,
  };

  return {
    cropId: canonicalCrop,
    canonicalCropName: meta.label,
    cropCategory: primary.crop_category,
    generatedAtIso: params.sowingDate
      ? `${params.sowingDate}T00:00:00.000Z`
      : '2026-06-01T00:00:00.000Z',
    regionalSuitability,
    irrigationPlan,
    fertilizerPlan,
    diseaseWatchlist,
    proactivePreventiveTasks,
    bilingualSummary,
  };
}
