import { describe, expect, it } from 'vitest';
import {
  canEnableTreatmentAdvice,
  MockDemoAnalysisService,
} from './analysisService';
import { AnalysisResponseSchema } from '@/lib/schemas/aiAnalysis';

describe('MockDemoAnalysisService', () => {
  const service = new MockDemoAnalysisService();
  const baseRequest = {
    crop: 'tomato' as const,
    das: 28,
    sampleSlot: 1,
    fileName: 'leaf-1.jpg',
    mimeType: 'image/jpeg',
    width: 1200,
    height: 900,
  };

  it('returns a clearly labelled DEMO confident response with treatment disabled', async () => {
    const res = await service.analyzeSample({
      ...baseRequest,
      demoScenario: 'confident',
    });
    expect(AnalysisResponseSchema.safeParse(res).success).toBe(true);
    expect(res.ok).toBe(true);
    expect(res.isDemo).toBe(true);
    expect(res.supportStatus).toBe('supported');
    expect(res.confidenceScore).toBeGreaterThan(0.65);
    expect(res.treatmentRecommendationsEnabled).toBe(false);
    expect(res.modelVersion).toBe('demo-stub-v0.1.0');
  });

  it('flags uncertain low-confidence responses for retake or expert review', async () => {
    const res = await service.analyzeSample({
      ...baseRequest,
      demoScenario: 'uncertain',
    });
    expect(res.ok).toBe(true);
    expect(res.supportStatus).toBe('uncertain');
    expect(res.recommendedAction).toBe('request-expert-review');
    expect(res.treatmentRecommendationsEnabled).toBe(false);
  });

  it('handles unsupported inputs without enabling treatment advice', async () => {
    const res = await service.analyzeSample({
      ...baseRequest,
      demoScenario: 'unsupported',
    });
    expect(res.ok).toBe(true);
    expect(res.supportStatus).toBe('unsupported');
    expect(res.recommendedAction).toBe('request-expert-review');
    expect(res.treatmentRecommendationsEnabled).toBe(false);
  });

  it('rejects blurry, dark, non-leaf, and low-resolution inputs', async () => {
    for (const quality of ['blurry', 'dark', 'non-leaf'] as const) {
      const res = await service.analyzeSample({
        ...baseRequest,
        demoScenario: quality,
      });
      expect(res.supportStatus).toBe('rejected');
      expect(res.imageQualityResult).toBe(quality);
      expect(res.recommendedAction).toBe('retake-photo');
    }

    const lowRes = await service.analyzeSample({
      ...baseRequest,
      width: 200,
      height: 200,
      demoScenario: 'confident',
    });
    expect(lowRes.supportStatus).toBe('rejected');
    expect(lowRes.imageQualityResult).toBe('low-resolution');
  });

  it('returns a retryable error state when analysis fails', async () => {
    const res = await service.analyzeSample({
      ...baseRequest,
      demoScenario: 'error',
    });
    expect(res.ok).toBe(false);
    expect(res.error?.retryable).toBe(true);
    expect(res.recommendedAction).toBe('retry-analysis');
    expect(res.treatmentRecommendationsEnabled).toBe(false);
  });

  it('only allows treatment advice when non-demo, supported, and agronomy-approved', () => {
    expect(
      canEnableTreatmentAdvice({
        isDemo: true,
        supportStatus: 'supported',
        agronomyApproved: true,
      }),
    ).toBe(false);
    expect(
      canEnableTreatmentAdvice({
        isDemo: false,
        supportStatus: 'uncertain',
        agronomyApproved: true,
      }),
    ).toBe(false);
    expect(
      canEnableTreatmentAdvice({
        isDemo: false,
        supportStatus: 'supported',
        agronomyApproved: true,
      }),
    ).toBe(true);
  });
});
