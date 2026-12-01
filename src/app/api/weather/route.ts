import { NextResponse } from 'next/server';
import {
  getWeatherProvider,
  WeatherAdvisoryRequestSchema,
  WeatherAdvisoryResponseSchema,
} from '@/lib/weather/weatherService';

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

  const provider = getWeatherProvider();
  const advisory = await provider.getAdvisory(parsed.data);
  const validated = WeatherAdvisoryResponseSchema.parse(advisory);

  return NextResponse.json(validated, {
    status: validated.status === 'unavailable' ? 503 : 200,
  });
}
