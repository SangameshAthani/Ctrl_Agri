import type {
  SpeciesAlternativePrediction,
  SupportedCropMaintenanceInfo,
} from '@/lib/ml/speciesTypes';
import type { ImageQualityFlag } from '@/lib/schemas/aiAnalysis';
import type { SupportedCrop } from '@/types/crop';

const PUBLIC_SCAN_STORAGE_KEY = 'ctrl_agri_pending_public_scan_v1';

export interface PublicPlantScanResult {
  ok: boolean;
  isPlant: boolean;
  identified?: boolean;
  rejectionReason?: string;
  statusMessage?: string;
  modelStatus?: string;
  commonName: string;
  kannadaName: string;
  botanicalName: string;
  scientificName?: string;
  family?: string;
  genus?: string;
  responseTimeMs?: number;
  confidenceScore: number;
  confidencePct?: number;
  classIndex?: number | null;
  topAlternatives?: SpeciesAlternativePrediction[];
  shortPlantInfo?: string;
  isSupportedByCtrlAgri?: boolean;
  matchedCropId: SupportedCrop | null;
  matchType?:
    | 'exact-species'
    | 'genus-relative'
    | 'unsupported-plant'
    | 'unidentified';
  cropCategory: string;
  cropMaintenanceInfo?: SupportedCropMaintenanceInfo | null;
  diseaseDetectionNotice?: string;
  modelInfo?: {
    name: string;
    version: string;
    architecture: string;
    inferenceLatencyMs: number;
    repositoryUrl: string;
    license: string;
  };
  imageQualityResult: ImageQualityFlag;
  analyzedAt: string;
  error?: string;
}

export interface PendingPublicScanSession {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
  imageBase64: string;
  result: PublicPlantScanResult;
  savedAt: string;
}

/**
 * Canonical Botanical / Scientific names and Kannada common names
 * for all 40 Karnataka crops in Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv.
 */
export const KARNATAKA_CROP_TAXONOMY: Record<
  SupportedCrop,
  { botanicalName: string; kannadaName: string }
> = {
  tomato: {
    botanicalName: 'Solanum lycopersicum',
    kannadaName: 'ಟೊಮೇಟೊ (Tamate)',
  },
  rice: {
    botanicalName: 'Oryza sativa',
    kannadaName: 'ಭತ್ತ (Bhatta / Paddy)',
  },
  cotton: {
    botanicalName: 'Gossypium hirsutum',
    kannadaName: 'ಹತ್ತಿ (Hatti)',
  },
  maize: {
    botanicalName: 'Zea mays',
    kannadaName: 'ಮೆಕ್ಕೆಜೋಳ (Mekkejola)',
  },
  jowar: {
    botanicalName: 'Sorghum bicolor',
    kannadaName: 'ಜೋಳ (Jola)',
  },
  ragi: {
    botanicalName: 'Eleusine coracana',
    kannadaName: 'ರಾಗಿ (Ragi)',
  },
  wheat: {
    botanicalName: 'Triticum aestivum / Triticum durum',
    kannadaName: 'ಗೋಧಿ (Godhi)',
  },
  sugarcane: {
    botanicalName: 'Saccharum officinarum',
    kannadaName: 'ಕಬ್ಬು (Kabbu)',
  },
  tobacco: {
    botanicalName: 'Nicotiana tabacum',
    kannadaName: 'ಹೊಗೆಸೊಪ್ಪು (Hogesoppu)',
  },
  groundnut: {
    botanicalName: 'Arachis hypogaea',
    kannadaName: 'ಶೇಂಗಾ / ಕಡಲೆಕಾಯಿ (Shenga)',
  },
  soybean: {
    botanicalName: 'Glycine max',
    kannadaName: 'ಸೋಯಾಬೀನ್ (Soyabean)',
  },
  'tur-dal': {
    botanicalName: 'Cajanus cajan',
    kannadaName: 'ತೊಗರಿ ಬೇಳೆ (Togari)',
  },
  pea: {
    botanicalName: 'Pisum sativum',
    kannadaName: 'ಬಟಾಣಿ (Batani)',
  },
  coffee: {
    botanicalName: 'Coffea arabica / Coffea canephora',
    kannadaName: 'ಕಾಫಿ (Coffee)',
  },
  arecanut: {
    botanicalName: 'Areca catechu',
    kannadaName: 'ಅಡಿಕೆ (Adike)',
  },
  coconut: {
    botanicalName: 'Cocos nucifera',
    kannadaName: 'ತೆಂಗು (Thengu)',
  },
  'black-pepper': {
    botanicalName: 'Piper nigrum',
    kannadaName: 'ಕಾಳುಮೆಣಸು (Kalu Menasu)',
  },
  cardamom: {
    botanicalName: 'Elettaria cardamomum',
    kannadaName: 'ಏಲಕ್ಕಿ (Yalakki)',
  },
  turmeric: {
    botanicalName: 'Curcuma longa',
    kannadaName: 'ಅರಿಶಿನ (Arishina)',
  },
  ginger: {
    botanicalName: 'Zingiber officinale',
    kannadaName: 'ಶುಂಠಿ (Shunti)',
  },
  chilli: {
    botanicalName: 'Capsicum annuum',
    kannadaName: 'ಮೆಣಸಿನಕಾಯಿ (Menasinakai)',
  },
  'chilli-byadgi': {
    botanicalName: 'Capsicum annuum var. Byadgi',
    kannadaName: 'ಬ್ಯಾಡಗಿ ಮೆಣಸಿನಕಾಯಿ (Byadgi Menasinakai)',
  },
  'chilli-green': {
    botanicalName: 'Capsicum annuum (Green / Guntur)',
    kannadaName: 'ಹಸಿ ಮೆಣಸಿನಕಾಯಿ (Hasi Menasinakai)',
  },
  'chilli-birds-eye': {
    botanicalName: 'Capsicum frutescens',
    kannadaName: 'ಜೀರಿಗೆ ಮೆಣಸು (Jeerige Menasu)',
  },
  capsicum: {
    botanicalName: 'Capsicum annuum (Grossum Group)',
    kannadaName: 'ದೊಣ್ಣೆ ಮೆಣಸಿನಕಾಯಿ (Donne Menasinakai)',
  },
  onion: {
    botanicalName: 'Allium cepa',
    kannadaName: 'ಈರುಳ್ಳಿ (Eerulli)',
  },
  garlic: {
    botanicalName: 'Allium sativum',
    kannadaName: 'ಬೆಳ್ಳುಳ್ಳಿ (Bellulli)',
  },
  potato: {
    botanicalName: 'Solanum tuberosum',
    kannadaName: 'ಆಲೂಗಡ್ಡೆ (Alugadde)',
  },
  'sweet-potato': {
    botanicalName: 'Ipomoea batatas',
    kannadaName: 'ಗೆಣಸು (Genasu)',
  },
  'sweet-corn': {
    botanicalName: 'Zea mays convar. saccharata',
    kannadaName: 'ಸಿಹಿ ಜೋಳ (Sihi Jola)',
  },
  brinjal: {
    botanicalName: 'Solanum melongena',
    kannadaName: 'ಬದನೆಕಾಯಿ (Badanekayi)',
  },
  mango: {
    botanicalName: 'Mangifera indica',
    kannadaName: 'ಮಾವು (Mavu)',
  },
  grapes: {
    botanicalName: 'Vitis vinifera',
    kannadaName: 'ದ್ರಾಕ್ಷಿ (Drakshi)',
  },
  pomegranate: {
    botanicalName: 'Punica granatum',
    kannadaName: 'ದಾಳಿಂಬೆ (Dalimbe)',
  },
  banana: {
    botanicalName: 'Musa acuminata / Musa paradisiaca',
    kannadaName: 'ಬಾಳೆ (Bale)',
  },
  rose: {
    botanicalName: 'Rosa hybrida',
    kannadaName: 'ಗುಲಾಬಿ (Gulabi)',
  },
  jasmine: {
    botanicalName: 'Jasminum sambac',
    kannadaName: 'ಮಲ್ಲಿಗೆ (Mallige)',
  },
  chrysanthemum: {
    botanicalName: 'Chrysanthemum indicum',
    kannadaName: 'ಸೇವಂತಿಗೆ (Sevanthi)',
  },
  marigold: {
    botanicalName: 'Tagetes erecta',
    kannadaName: 'ಚೆಂಡು ಹೂವು (Chendu Huvu)',
  },
  gerbera: {
    botanicalName: 'Gerbera jamesonii',
    kannadaName: 'ಜೆರ್ಬೆರಾ (Gerbera)',
  },
};

export function savePendingPublicScan(session: PendingPublicScanSession): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(session);
  try {
    window.sessionStorage.setItem(PUBLIC_SCAN_STORAGE_KEY, serialized);
  } catch {
    // Ignore sessionStorage quota issues
  }
  try {
    window.localStorage.setItem(PUBLIC_SCAN_STORAGE_KEY, serialized);
  } catch {
    // Ignore localStorage quota issues
  }
}

export function loadPendingPublicScan(): PendingPublicScanSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.sessionStorage.getItem(PUBLIC_SCAN_STORAGE_KEY) ??
      window.localStorage.getItem(PUBLIC_SCAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingPublicScanSession;
    if (!parsed || !parsed.imageBase64 || !parsed.result) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingPublicScan(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PUBLIC_SCAN_STORAGE_KEY);
    window.localStorage.removeItem(PUBLIC_SCAN_STORAGE_KEY);
  } catch {
    // Ignore storage clear errors
  }
}
