import { z } from 'zod';
import { SUPPORTED_CROPS } from '@/types/crop';

export const ImageQualityFlagSchema = z.enum([
  'acceptable',
  'blurry',
  'dark',
  'non-leaf',
  'low-resolution',
]);

export const AnalysisSupportStatusSchema = z.enum([
  'supported',
  'unsupported',
  'uncertain',
  'rejected',
]);

export const RecommendedNextActionSchema = z.enum([
  'proceed-with-caution',
  'retake-photo',
  'request-expert-review',
  'retry-analysis',
]);

export const DemoScenarioSchema = z.enum([
  'confident',
  'uncertain',
  'blurry',
  'dark',
  'non-leaf',
  'unsupported',
  'error',
]);

export const SeverityLevelSchema = z.enum([
  'none',
  'mild',
  'moderate',
  'severe',
]);

export const SampleImagePayloadSchema = z.object({
  slot: z.number().int().min(1).max(6),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  imageBase64: z.string().max(15_000_000).optional(),
  fieldZone: z.string().max(120).optional(),
  observationNote: z.string().max(300).optional(),
});

export const WeatherTelemetryContextSchema = z.object({
  temperatureC: z.number(),
  relativeHumidityPct: z.number(),
  windSpeedKmh: z.number(),
  precipitationMm: z.number().optional(),
  dewPointC: z.number().optional(),
  leafWetnessRisk: z.enum(['low', 'moderate', 'high']),
  locationLabel: z.string(),
});

export const PrioritizedTreatmentStepsSchema = z.object({
  cultural: z.array(z.string()),
  biological: z.array(z.string()),
  chemicalSafetyGated: z.array(z.string()),
});

export const BilingualFarmerSummarySchema = z.object({
  en: z.string(),
  kn: z.string(),
});

export const DetectedPlantInfoSchema = z.object({
  cropId: z.enum(SUPPORTED_CROPS),
  cropName: z.string(),
  cropCategory: z.string(),
  identificationConfidence: z.number().min(0).max(1),
  wasAutoDetected: z.boolean(),
  karnatakaRegions: z.string(),
  season: z.string(),
  optimalSoilPh: z.string().optional(),
  optimalTempC: z.string().optional(),
  optimalHumidityPct: z.string().optional(),
});

export const DatasetDiseaseMatchSchema = z.object({
  recordId: z.string(),
  cropName: z.string(),
  cropCategory: z.string(),
  diseaseName: z.string(),
  pathogenType: z.string(),
  causalAgent: z.string(),
  affectedPlantParts: z.string(),
  visualSymptoms: z.string(),
  severityRiskLevel: z.string(),
  triggerWeatherConditions: z.string(),
  organicBioSolution: z.string(),
  chemicalSolutionDosage: z.string(),
  preventiveMeasures: z.string(),
  diseaseWateringAdjustment: z.string(),
  irrigationMethod: z.string(),
  waterRequirementMm: z.string(),
  wateringSchedulePlan: z.string(),
  criticalIrrigationStages: z.string(),
  npkFertilizerGuidance: z.string(),
});

export const AnalysisRequestSchema = z.object({
  crop: z.union([z.enum(SUPPORTED_CROPS), z.literal('auto')]).optional(),
  das: z.number().int().min(0).max(500).optional(),
  growthStage: z.string().max(120).optional(),
  sampleSlot: z.number().int().min(1).max(6),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  demoScenario: DemoScenarioSchema.optional(),
  imageBase64: z.string().max(15_000_000).optional(),
  sampleImages: z.array(SampleImagePayloadSchema).max(6).optional(),
  symptoms: z.array(z.string()).max(10).optional(),
  notes: z.string().max(1000).optional(),
  district: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  weatherContext: WeatherTelemetryContextSchema.optional(),
});

export const AnalysisResponseSchema = z.object({
  ok: z.boolean(),
  isDemo: z.boolean(),
  modelVersion: z.string(),
  analyzedAt: z.string().datetime(),
  imageQualityResult: ImageQualityFlagSchema,
  supportStatus: AnalysisSupportStatusSchema,
  predictedObservation: z.string().nullable(),
  confidenceScore: z.number().min(0).max(1).nullable(),
  agronomyApproved: z.boolean(),
  treatmentRecommendationsEnabled: z.boolean(),
  uncertaintyNotice: z.string(),
  recommendedAction: RecommendedNextActionSchema,
  severityLevel: SeverityLevelSchema.optional(),
  treatmentAdvice: z.array(z.string()).optional(),
  observedHealthScore: z.number().int().min(0).max(100).optional(),
  primaryDiagnosis: z.string().optional(),
  differentialDiagnoses: z.array(z.string()).optional(),
  weatherProgressionRisk: z.string().optional(),
  bilingualSummary: BilingualFarmerSummarySchema.optional(),
  prioritizedTreatmentSteps: PrioritizedTreatmentStepsSchema.optional(),
  weatherSnapshot: WeatherTelemetryContextSchema.optional(),
  detectedPlant: DetectedPlantInfoSchema.optional(),
  datasetMatch: DatasetDiseaseMatchSchema.optional(),
  dataSource: z
    .enum([
      'live-gemini-vision',
      'live-agronomy-engine',
      'demo-simulation',
      'offline-cached',
    ])
    .optional(),
  error: z
    .object({
      code: z.string(),
      message: z.string(),
      retryable: z.boolean(),
    })
    .optional(),
});

export type ImageQualityFlag = z.infer<typeof ImageQualityFlagSchema>;
export type AnalysisSupportStatus = z.infer<typeof AnalysisSupportStatusSchema>;
export type RecommendedNextAction = z.infer<typeof RecommendedNextActionSchema>;
export type DemoScenario = z.infer<typeof DemoScenarioSchema>;
export type SeverityLevel = z.infer<typeof SeverityLevelSchema>;
export type SampleImagePayload = z.infer<typeof SampleImagePayloadSchema>;
export type WeatherTelemetryContext = z.infer<
  typeof WeatherTelemetryContextSchema
>;
export type PrioritizedTreatmentSteps = z.infer<
  typeof PrioritizedTreatmentStepsSchema
>;
export type BilingualFarmerSummary = z.infer<
  typeof BilingualFarmerSummarySchema
>;
export type DetectedPlantInfo = z.infer<typeof DetectedPlantInfoSchema>;
export type DatasetDiseaseMatch = z.infer<typeof DatasetDiseaseMatchSchema>;
export type AnalysisRequest = z.infer<typeof AnalysisRequestSchema>;
export type AnalysisResponse = z.infer<typeof AnalysisResponseSchema>;
