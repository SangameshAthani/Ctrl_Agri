import { NextResponse } from 'next/server';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import { getMicrosoftSpeciesModelCatalogSummary } from '@/lib/ml/microsoftSpeciesClassifier';

export async function GET() {
  try {
    const info = getMicrosoftSpeciesModelCatalogSummary();
    logApiRequest({
      method: 'GET',
      path: '/api/v1/species/model-info',
      status: 200,
      userId: 'system',
    });

    return NextResponse.json({
      ok: true,
      ...info,
    });
  } catch (error) {
    logApiError({
      method: 'GET',
      path: '/api/v1/species/model-info',
      error,
    });
    return NextResponse.json(
      {
        ok: false,
        error: 'Failed to load Microsoft Species Classification model metadata.',
      },
      { status: 500 }
    );
  }
}
