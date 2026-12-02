import { NextResponse } from 'next/server';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import {
  getWeatherProvider,
  WeatherAdvisoryRequestSchema,
  WeatherAdvisoryResponseSchema,
} from '@/lib/weather/weatherService';

export async function GET(request: Request) {
  const start = Date.now();
  try {
    const { searchParams } = new URL(request.url);
    const latRaw =
      searchParams.get('latitude') ?? searchParams.get('lat') ?? undefined;
    const lonRaw =
      searchParams.get('longitude') ?? searchParams.get('lon') ?? undefined;
    const hasCoords =
      latRaw !== undefined &&
      latRaw !== '' &&
      lonRaw !== undefined &&
      lonRaw !== '';
    const district =
      searchParams.get('district')?.trim() ||
      (hasCoords ? 'GPS Field Coordinates' : 'Bengaluru Rural');
    const state =
      searchParams.get('state')?.trim() ||
      (hasCoords ? 'Live GPS' : 'Karnataka');
    const pincode = searchParams.get('pincode')?.trim() || undefined;
    const crop = searchParams.get('crop')?.trim() || undefined;
    const dasRaw = searchParams.get('das') ?? undefined;

    const payload: Record<string, unknown> = { district, state };
    if (latRaw !== undefined && latRaw !== '') {
      payload.latitude = Number(latRaw);
    }
    if (lonRaw !== undefined && lonRaw !== '') {
      payload.longitude = Number(lonRaw);
    }
    if (pincode) payload.pincode = pincode;
    if (crop) payload.crop = crop;
    if (dasRaw !== undefined && dasRaw !== '') {
      payload.das = Number(dasRaw);
    }

    const parsed = WeatherAdvisoryRequestSchema.safeParse(payload);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Invalid weather advisory query parameters.',
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const provider = getWeatherProvider();
    const advisory = await provider.getAdvisory(parsed.data);
    const validated = WeatherAdvisoryResponseSchema.parse(advisory);

    logApiRequest({
      method: 'GET',
      path: '/api/weather',
      status: validated.status === 'unavailable' ? 503 : 200,
      durationMs: Date.now() - start,
    });

    return NextResponse.json(validated, {
      status: validated.status === 'unavailable' ? 503 : 200,
    });
  } catch (error) {
    logApiError({ method: 'GET', path: '/api/weather', error });
    return NextResponse.json(
      { error: 'Unable to fetch weather advisory.' },
      { status: 500 },
    );
  }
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

  const parsed = WeatherAdvisoryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Invalid weather advisory request.',
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  try {
    const provider = getWeatherProvider();
    const advisory = await provider.getAdvisory(parsed.data);
    const validated = WeatherAdvisoryResponseSchema.parse(advisory);

    logApiRequest({
      method: 'POST',
      path: '/api/weather',
      status: validated.status === 'unavailable' ? 503 : 200,
      durationMs: Date.now() - start,
    });

    return NextResponse.json(validated, {
      status: validated.status === 'unavailable' ? 503 : 200,
    });
  } catch (error) {
    logApiError({ method: 'POST', path: '/api/weather', error });
    return NextResponse.json(
      { error: 'Unable to process weather advisory request.' },
      { status: 500 },
    );
  }
}
