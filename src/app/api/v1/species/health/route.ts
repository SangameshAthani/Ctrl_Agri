import { NextResponse } from 'next/server';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import { getMicrosoftSpeciesServiceHealth } from '@/lib/ml/microsoftSpeciesClassifier';

export async function GET() {
  try {
    const health = await getMicrosoftSpeciesServiceHealth();
    logApiRequest({
      method: 'GET',
      path: '/api/v1/species/health',
      status: health.ok ? 200 : 503,
      userId: 'system',
    });

    return NextResponse.json(health, {
      status: health.ok ? 200 : 503,
    });
  } catch (error) {
    logApiError({
      method: 'GET',
      path: '/api/v1/species/health',
      error,
    });
    return NextResponse.json(
      {
        ok: false,
        status: 'error',
        modelLoaded: false,
        error: 'Failed to check Microsoft Species Classification health.',
      },
      { status: 503 }
    );
  }
}
