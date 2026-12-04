import type { SupportedCrop } from '@/types/crop';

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
