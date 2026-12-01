import type {
  AnalysisRequest,
  AnalysisResponse,
} from '@/lib/schemas/aiAnalysis';

export const LOW_CONFIDENCE_THRESHOLD = 0.65;

export interface CropAnalysisService {
  readonly serviceName: string;
  readonly isDemo: boolean;
  analyzeSample(request: AnalysisRequest): Promise<AnalysisResponse>;
}

/**
 * Pure helper enforcing the safety gate:
 * Treatment & chemical advice is ONLY enabled when:
 * 1. It is NOT a demo/mock model
 * 2. The result is 'supported'
 * 3. Agronomy content for that crop & condition is explicitly reviewed & approved.
 */
export function canEnableTreatmentAdvice(params: {
  isDemo: boolean;
  supportStatus: AnalysisResponse['supportStatus'];
  agronomyApproved: boolean;
}): boolean {
  return (
    !params.isDemo &&
    params.supportStatus === 'supported' &&
    params.agronomyApproved
  );
}

export class MockDemoAnalysisService implements CropAnalysisService {
  readonly serviceName = 'MockDemoAnalysisService';
  readonly isDemo = true;
  private readonly modelVersion = 'demo-stub-v0.1.0';

  async analyzeSample(request: AnalysisRequest): Promise<AnalysisResponse> {
    const analyzedAt = new Date().toISOString();
    const scenario = request.demoScenario ?? 'uncertain';

    // Check basic resolution before running demo scenarios
    if (
      typeof request.width === 'number' &&
      typeof request.height === 'number' &&
      (request.width < 320 || request.height < 320)
    ) {
      return {
        ok: true,
        isDemo: true,
        modelVersion: this.modelVersion,
        analyzedAt,
        imageQualityResult: 'low-resolution',
        supportStatus: 'rejected',
        predictedObservation: null,
        confidenceScore: null,
        agronomyApproved: false,
        treatmentRecommendationsEnabled: false,
        uncertaintyNotice:
          'DEMO: Image resolution is too low (<320px). Please retake the photo closer to the leaf.',
        recommendedAction: 'retake-photo',
      };
    }

    switch (scenario) {
      case 'error':
        return {
          ok: false,
          isDemo: true,
          modelVersion: this.modelVersion,
          analyzedAt,
          imageQualityResult: 'acceptable',
          supportStatus: 'rejected',
          predictedObservation: null,
          confidenceScore: null,
          agronomyApproved: false,
          treatmentRecommendationsEnabled: false,
          uncertaintyNotice:
            'DEMO: Simulated analysis service failure. You can retry or request expert review.',
          recommendedAction: 'retry-analysis',
          error: {
            code: 'DEMO_SERVICE_UNAVAILABLE',
            message:
              'Analysis service could not be reached (simulated error). Please retry.',
            retryable: true,
          },
        };

      case 'blurry':
      case 'dark':
      case 'non-leaf':
        return {
          ok: true,
          isDemo: true,
          modelVersion: this.modelVersion,
          analyzedAt,
          imageQualityResult: scenario,
          supportStatus: 'rejected',
          predictedObservation: null,
          confidenceScore: null,
          agronomyApproved: false,
          treatmentRecommendationsEnabled: false,
          uncertaintyNotice: `DEMO: Sample flagged as "${scenario}". Please retake a clear, well-lit leaf photo.`,
          recommendedAction: 'retake-photo',
        };

      case 'unsupported':
        return {
          ok: true,
          isDemo: true,
          modelVersion: this.modelVersion,
          analyzedAt,
          imageQualityResult: 'acceptable',
          supportStatus: 'unsupported',
          predictedObservation: 'Unrecognized visual pattern (DEMO)',
          confidenceScore: 0.42,
          agronomyApproved: false,
          treatmentRecommendationsEnabled: false,
          uncertaintyNotice:
            'DEMO: This condition is not supported by the current model. Request expert review.',
          recommendedAction: 'request-expert-review',
        };

      case 'confident': {
        const confidence = 0.84;
        return {
          ok: true,
          isDemo: true,
          modelVersion: this.modelVersion,
          analyzedAt,
          imageQualityResult: 'acceptable',
          supportStatus: 'supported',
          predictedObservation: `Demo observation for ${request.crop} (not a confirmed diagnosis)`,
          confidenceScore: confidence,
          agronomyApproved: false,
          treatmentRecommendationsEnabled: canEnableTreatmentAdvice({
            isDemo: true,
            supportStatus: 'supported',
            agronomyApproved: false,
          }),
          uncertaintyNotice:
            'DEMO ONLY: High confidence is not proof of correctness. Treatment advice remains disabled until model and agronomy sources are validated.',
          recommendedAction: 'proceed-with-caution',
        };
      }

      case 'uncertain':
      default: {
        const confidence = 0.51;
        return {
          ok: true,
          isDemo: true,
          modelVersion: this.modelVersion,
          analyzedAt,
          imageQualityResult: 'acceptable',
          supportStatus: 'uncertain',
          predictedObservation: `Uncertain visual pattern on ${request.crop} (DEMO)`,
          confidenceScore: confidence,
          agronomyApproved: false,
          treatmentRecommendationsEnabled: false,
          uncertaintyNotice: `DEMO: Confidence (${Math.round(confidence * 100)}%) is below the ${Math.round(LOW_CONFIDENCE_THRESHOLD * 100)}% threshold. Please retake or request expert review.`,
          recommendedAction: 'request-expert-review',
        };
      }
    }
  }
}

export function getCropAnalysisService(): CropAnalysisService {
  // Real inference is only enabled when AI_SERVICE_URL and AI_SERVICE_API_KEY
  // are configured on the server AND a validated adapter is wired in.
  return new MockDemoAnalysisService();
}
