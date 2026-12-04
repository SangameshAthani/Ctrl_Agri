import type { SupportedCropMaintenanceInfo } from '@/lib/ml/speciesTypes';
import type { SupportedCrop } from '@/types/crop';

export type PlantNetOrgan = 'auto' | 'leaf' | 'flower' | 'fruit' | 'bark';

export interface PlantNetMatchItem {
  rank: number;
  commonName: string;
  commonNames: string[];
  scientificName: string;
  scientificNameWithoutAuthor: string;
  family: string;
  genus: string;
  score: number; // 0.0 to 1.0
  confidencePct: number; // 0 to 100
  gbifId?: string;
  powoId?: string;
  matchedCropId: SupportedCrop | null;
}

export interface PlantNetIdentificationResult {
  ok: boolean;
  status: 'identified' | 'uncertain' | 'failed';
  identified: boolean;
  isUncertain: boolean;
  message: string;
  commonName: string;
  scientificName: string;
  family: string;
  genus: string;
  score: number;
  confidencePct: number;
  matches: PlantNetMatchItem[];
  shortDescription: string;
  matchedCropId: SupportedCrop | null;
  isSupportedByCtrlAgri: boolean;
  cropMaintenanceInfo: SupportedCropMaintenanceInfo | null;
  organUsed: PlantNetOrgan;
  responseTimeMs: number;
  analyzedAt: string;
  cached?: boolean;
  error?: string;
}

export type FieldTestSlotStatus =
  | 'empty'
  | 'ready'
  | 'scanning'
  | 'identified'
  | 'uncertain'
  | 'failed';

export interface PlantNetFieldSampleSlot {
  slotNumber: 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  status: FieldTestSlotStatus;
  fileName?: string;
  previewDataUrl?: string;
  cleanBase64?: string;
  mimeType?: string;
  imageHash?: string;
  organ?: PlantNetOrgan;
  result?: PlantNetIdentificationResult;
  errorMessage?: string;
  updatedAt?: string;
}

export interface PlantNetFieldTestSummary {
  totalSamples: number;
  completedCount: number;
  uncertainCount: number;
  failedCount: number;
  pendingCount: number;
  averageResponseTimeMs: number;
  maxResponseTimeMs: number;
}

export function computeFieldTestSummary(
  slots: PlantNetFieldSampleSlot[]
): PlantNetFieldTestSummary {
  const totalSamples = 6;
  const completedCount = slots.filter((s) => s.status === 'identified').length;
  const uncertainCount = slots.filter((s) => s.status === 'uncertain').length;
  const failedCount = slots.filter((s) => s.status === 'failed').length;
  const pendingCount =
    totalSamples - completedCount - uncertainCount - failedCount;

  const responseTimes = slots
    .map((s) => s.result?.responseTimeMs)
    .filter((ms): ms is number => typeof ms === 'number' && ms > 0);

  const averageResponseTimeMs =
    responseTimes.length > 0
      ? Math.round(
          responseTimes.reduce((sum, val) => sum + val, 0) /
            responseTimes.length
        )
      : 0;
  const maxResponseTimeMs =
    responseTimes.length > 0 ? Math.max(...responseTimes) : 0;

  return {
    totalSamples,
    completedCount,
    uncertainCount,
    failedCount,
    pendingCount,
    averageResponseTimeMs,
    maxResponseTimeMs,
  };
}

