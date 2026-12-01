import { NextResponse } from 'next/server';
import { getCropAnalysisService } from '@/lib/ai/analysisService';
import {
  AnalysisRequestSchema,
  AnalysisResponseSchema,
} from '@/lib/schemas/aiAnalysis';

export async function POST(request: Request) {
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

  const service = getCropAnalysisService();
  const result = await service.analyzeSample(parsed.data);
  const validated = AnalysisResponseSchema.parse(result);

  return NextResponse.json(validated, {
    status: validated.ok ? 200 : 503,
  });
}
