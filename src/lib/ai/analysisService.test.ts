import { describe, expect, it } from 'vitest';
import {
  canEnableTreatmentAdvice,
  GeminiCropAnalysisService,
  MockDemoAnalysisService,
} from './analysisService';
import { AnalysisResponseSchema } from '@/lib/schemas/aiAnalysis';
import {
  buildAgronomicWeatherAlerts,
  computeLeafWetnessRisk,
} from '@/lib/weather/weatherService';

describe('MockDemoAnalysisService & GeminiCropAnalysisService', () => {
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

  it('GeminiCropAnalysisService returns structured primaryDiagnosis, differentialDiagnoses, bilingualSummary, weatherProgressionRisk, and prioritizedTreatmentSteps', async () => {
    const geminiService = new GeminiCropAnalysisService();
    const res = await geminiService.analyzeSample({
      ...baseRequest,
      growthStage: 'Vegetative Canopy Growth (15–35 DAS)',
      symptoms: ['Leaf spots'],
      notes: 'Observed concentric brown spots on lower leaves',
      weatherContext: {
        locationLabel: 'Bengaluru Rural, Karnataka',
        temperatureC: 24.5,
        relativeHumidityPct: 86,
        precipitationMm: 4.2,
        windSpeedKmh: 16.5,
        dewPointC: 21.8,
        leafWetnessRisk: 'high',
      },
    });

    expect(AnalysisResponseSchema.safeParse(res).success).toBe(true);
    expect(res.ok).toBe(true);
    expect(res.isDemo).toBe(false);
    expect(res.supportStatus).toBe('supported');
    expect(res.primaryDiagnosis).toBeTruthy();
    expect(Array.isArray(res.differentialDiagnoses)).toBe(true);
    expect(res.weatherProgressionRisk).toBeTruthy();
    expect(res.bilingualSummary?.en).toBeTruthy();
    expect(res.bilingualSummary?.kn).toBeTruthy();
    expect(res.prioritizedTreatmentSteps?.cultural.length).toBeGreaterThan(0);
    expect(res.prioritizedTreatmentSteps?.biological.length).toBeGreaterThan(0);
    expect(
      res.prioritizedTreatmentSteps?.chemicalSafetyGated.length,
    ).toBeGreaterThan(0);
    expect(typeof res.observedHealthScore).toBe('number');
  });

  it('computes leaf wetness risk and dynamic agronomic weather alerts accurately', () => {
    expect(computeLeafWetnessRisk(23, 88, 21.5, 2.0)).toBe('high');
    expect(computeLeafWetnessRisk(32, 42, 16.0, 0)).toBe('low');

    const alerts = buildAgronomicWeatherAlerts(
      {
        temperatureC: 22.5,
        tempMinC: 18.0,
        tempMaxC: 25.5,
        relativeHumidityPct: 85,
        dewPointC: 20.4,
        precipitationMm: 6.5,
        precipitationProbabilityPct: 75,
        windSpeedKmh: 18.2,
        leafWetnessRisk: 'high',
        soilMoisturePct: 38,
        evapotranspirationMm: 3.4,
      },
      'tomato',
    );

    expect(alerts.some((a) => a.category === 'fungal-risk')).toBe(true);
    expect(alerts.some((a) => a.category === 'spray-window')).toBe(true);
    expect(alerts.some((a) => a.category === 'irrigation')).toBe(true);
  });
});
