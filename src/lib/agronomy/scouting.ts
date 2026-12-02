import type { AnalysisResponse } from '@/lib/schemas/aiAnalysis';

export const MIN_SCOUTING_SAMPLES = 5;
export const MAX_SCOUTING_SAMPLES = 6;
export const MIN_RECOMMENDED_DIMENSION_PX = 320;
export const MAX_SAMPLE_BYTES = 10 * 1024 * 1024; // 10 MB

export type SampleSlotStatus =
  | 'empty'
  | 'checking'
  | 'ready'
  | 'low-quality'
  | 'invalid';

export interface ScoutingSampleItem {
  slot: number; // 1..6
  status: SampleSlotStatus;
  fileName?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  width?: number;
  height?: number;
  qualityNote?: string;
  fieldZone?: string;
  observationNote?: string;
  /** Small preview data URL for local session display only (not persisted if oversized). */
  previewUrl?: string;
  /** Compact base64 JPEG payload for AI vision analysis during session submission. */
  imageBase64?: string;
}

export type AnalysisStatus = 'not-connected' | 'demo-only' | 'ai-analyzed';

export type TrendLabel =
  | 'Improving'
  | 'Stable'
  | 'Worsening'
  | 'Insufficient data';

export interface ScoutingVisitRecord {
  id: string;
  cycleId: string;
  visitDate: string;
  visitNotes?: string;
  samples: ScoutingSampleItem[];
  validSampleCount: number;
  analysisStatus: AnalysisStatus;
  modelVersion?: string;
  analyzedAt?: string;
  expertReviewRequested?: boolean;
  lastAnalysis?: AnalysisResponse;
  /** Optional numeric score (0-100) only when real or explicitly scored; undefined when AI is not connected. */
  observedHealthScore?: number;
  createdAt: string;
}

export interface BatchValidationResult {
  canSubmit: boolean;
  validCount: number;
  invalidCount: number;
  message: string;
}

export function isValidSampleStatus(status: SampleSlotStatus): boolean {
  return status === 'ready' || status === 'low-quality';
}

export function validateScoutingBatch(
  samples: readonly ScoutingSampleItem[],
): BatchValidationResult {
  const validCount = samples.filter((s) => isValidSampleStatus(s.status)).length;
  const invalidCount = samples.filter((s) => s.status === 'invalid').length;
  const checkingCount = samples.filter((s) => s.status === 'checking').length;

  if (checkingCount > 0) {
    return {
      canSubmit: false,
      validCount,
      invalidCount,
      message: 'Still checking image quality. Please wait a moment.',
    };
  }

  if (invalidCount > 0) {
    return {
      canSubmit: false,
      validCount,
      invalidCount,
      message: `${invalidCount} sample slot${invalidCount === 1 ? ' has' : 's have'} an invalid file. Please retake or remove before submitting.`,
    };
  }

  if (validCount < MIN_SCOUTING_SAMPLES) {
    return {
      canSubmit: false,
      validCount,
      invalidCount,
      message: `Please add at least ${MIN_SCOUTING_SAMPLES} valid plant or leaf samples (currently ${validCount} of ${MIN_SCOUTING_SAMPLES}–${MAX_SCOUTING_SAMPLES}).`,
    };
  }

  return {
    canSubmit: true,
    validCount,
    invalidCount,
    message: `Batch ready: ${validCount} valid sample${validCount === 1 ? '' : 's'} attached.`,
  };
}

export function evaluateImageMetadata(params: {
  mimeType: string;
  fileSizeBytes: number;
  width?: number;
  height?: number;
}): { status: SampleSlotStatus; qualityNote: string } {
  if (!params.mimeType.startsWith('image/')) {
    return {
      status: 'invalid',
      qualityNote: 'Unsupported file type. Please choose a photo (JPEG, PNG, or WebP).',
    };
  }

  if (params.fileSizeBytes <= 0) {
    return {
      status: 'invalid',
      qualityNote: 'File appears empty (0 bytes). Please retake the photo.',
    };
  }

  if (params.fileSizeBytes > MAX_SAMPLE_BYTES) {
    return {
      status: 'invalid',
      qualityNote: 'Image is larger than 10 MB. Please use a smaller photo.',
    };
  }

  if (
    typeof params.width === 'number' &&
    typeof params.height === 'number' &&
    (params.width < MIN_RECOMMENDED_DIMENSION_PX ||
      params.height < MIN_RECOMMENDED_DIMENSION_PX)
  ) {
    return {
      status: 'low-quality',
      qualityNote: `Low resolution (${params.width}×${params.height}px). Consider retaking closer or in brighter light.`,
    };
  }

  if (typeof params.width === 'number' && typeof params.height === 'number') {
    return {
      status: 'ready',
      qualityNote: `Good resolution (${params.width}×${params.height}px).`,
    };
  }

  return {
    status: 'ready',
    qualityNote: 'Image accepted.',
  };
}

export interface VisitComparisonResult {
  trend: TrendLabel;
  reason: string;
}

export function compareScoutingVisits(
  current: ScoutingVisitRecord,
  previous: ScoutingVisitRecord | null,
): VisitComparisonResult {
  if (!previous) {
    return {
      trend: 'Insufficient data',
      reason:
        'This is the first recorded visit for this crop cycle. At least two comparable visits are needed for a trend.',
    };
  }

  if (
    current.validSampleCount < MIN_SCOUTING_SAMPLES ||
    previous.validSampleCount < MIN_SCOUTING_SAMPLES
  ) {
    return {
      trend: 'Insufficient data',
      reason:
        'One or both visits have fewer than 5 valid samples, so no trend is generated.',
    };
  }

  if (
    current.analysisStatus === 'not-connected' ||
    previous.analysisStatus === 'not-connected' ||
    typeof current.observedHealthScore !== 'number' ||
    typeof previous.observedHealthScore !== 'number'
  ) {
    return {
      trend: 'Insufficient data',
      reason:
        'AI analysis is not connected yet, so no automated health trend is generated.',
    };
  }

  const delta = current.observedHealthScore - previous.observedHealthScore;
  if (delta >= 5) {
    return {
      trend: 'Improving',
      reason: `Observed score increased by ${delta} points compared with ${previous.visitDate}.`,
    };
  }
  if (delta <= -5) {
    return {
      trend: 'Worsening',
      reason: `Observed score decreased by ${Math.abs(delta)} points compared with ${previous.visitDate}.`,
    };
  }
  return {
    trend: 'Stable',
    reason: `Observed score is within 5 points of the previous visit (${previous.visitDate}).`,
  };
}
