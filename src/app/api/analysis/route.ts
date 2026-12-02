import { NextResponse } from 'next/server';
import {
  GEMINI_VISION_MODEL,
  getCropAnalysisService,
  LOW_CONFIDENCE_THRESHOLD,
} from '@/lib/ai/analysisService';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import {
  AnalysisRequestSchema,
  AnalysisResponseSchema,
} from '@/lib/schemas/aiAnalysis';

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: 'GeminiCropAnalysisService',
      modelVersion: GEMINI_VISION_MODEL,
      configured: Boolean(
        process.env.GEMINI_API_KEY || process.env.AI_SERVICE_API_KEY,
      ),
      lowConfidenceThreshold: LOW_CONFIDENCE_THRESHOLD,
    },
    { status: 200 },
  );
}

export async function POST(request: Request) {
  const start = Date.now();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 },
    );
  }

  const parsed = AnalysisRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed for analysis request.',
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  try {
    const service = getCropAnalysisService();
    const result = await service.analyzeSample(parsed.data);
    const validated = AnalysisResponseSchema.parse(result);

    logApiRequest({
      method: 'POST',
      path: '/api/analysis',
      status: validated.ok ? 200 : 503,
      durationMs: Date.now() - start,
    });

    return NextResponse.json(validated, {
      status: validated.ok ? 200 : 503,
    });
  } catch (error) {
    logApiError({ method: 'POST', path: '/api/analysis', error });
    return NextResponse.json(
      { error: 'Failed to process crop analysis request.' },
      { status: 500 },
    );
  }
}
