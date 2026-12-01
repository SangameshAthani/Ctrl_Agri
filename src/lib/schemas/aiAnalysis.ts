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

export const AnalysisRequestSchema = z.object({
  crop: z.enum(SUPPORTED_CROPS),
  das: z.number().int().min(0).max(365).optional(),
  sampleSlot: z.number().int().min(1).max(6),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  demoScenario: DemoScenarioSchema.optional(),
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
export type AnalysisRequest = z.infer<typeof AnalysisRequestSchema>;
export type AnalysisResponse = z.infer<typeof AnalysisResponseSchema>;
