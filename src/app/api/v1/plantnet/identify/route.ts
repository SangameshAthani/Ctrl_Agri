import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth/authGuard';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import {
  identifyPlantWithPlantNet,
  PlantNetServiceError,
} from '@/lib/plantnet/plantnetService';
import type { PlantNetOrgan } from '@/lib/plantnet/plantnetTypes';

const VALID_ORGANS: PlantNetOrgan[] = ['auto', 'leaf', 'flower', 'fruit', 'bark'];

// Simple per-IP rate limiter for unauthenticated/guest requests to protect Pl@ntNet quota
const ipRequestTimestamps = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_MINUTE = 30;

function checkRateLimit(clientIp: string): boolean {
  const now = Date.now();
  const timestamps = (ipRequestTimestamps.get(clientIp) ?? []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= MAX_REQUESTS_PER_MINUTE) {
    ipRequestTimestamps.set(clientIp, timestamps);
    return false;
  }
  timestamps.push(now);
  ipRequestTimestamps.set(clientIp, timestamps);
  return true;
}

function normalizeOrgan(raw?: string | null): PlantNetOrgan {
  const cleaned = (raw ?? 'auto').trim().toLowerCase() as PlantNetOrgan;
  return VALID_ORGANS.includes(cleaned) ? cleaned : 'auto';
}

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  try {
    // Check optional existing auth session while also supporting guest/overview & field test scanner usage
    const session = getSessionFromRequest(request);
    const clientIp =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      '127.0.0.1';

    if (!session && !checkRateLimit(clientIp)) {
      return NextResponse.json(
        {
          ok: false,
          status: 'failed',
          identified: false,
          isUncertain: false,
          error:
            'Too many scan requests from this device. Please wait a minute and try again.',
          responseTimeMs: Date.now() - startTime,
        },
        { status: 429 }
      );
    }

    const contentType = request.headers.get('content-type') ?? '';
    let imageBuffer: Buffer | null = null;
    let organ: PlantNetOrgan = 'auto';
    let bypassCache = false;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const fileEntry =
        formData.get('image') ??
        formData.get('images') ??
        formData.get('file');
      const organEntry = formData.get('organ') ?? formData.get('organs');
      if (typeof organEntry === 'string') {
        organ = normalizeOrgan(organEntry);
      }
      if (formData.get('bypassCache') === 'true') {
        bypassCache = true;
      }

      if (fileEntry && typeof (fileEntry as Blob).arrayBuffer === 'function') {
        const arrayBuf = await (fileEntry as Blob).arrayBuffer();
        imageBuffer = Buffer.from(arrayBuf);
      } else if (typeof fileEntry === 'string' && fileEntry.trim().length > 0) {
        const cleaned = fileEntry
          .trim()
          .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
        imageBuffer = Buffer.from(cleaned, 'base64');
      }
    } else {
      const body = (await request.json().catch(() => null)) as {
        imageBase64?: string;
        image?: string;
        organ?: string;
        bypassCache?: boolean;
      } | null;

      if (!body) {
        return NextResponse.json(
          {
            ok: false,
            status: 'failed',
            identified: false,
            isUncertain: false,
            error: 'Invalid request body. Please provide an image to identify.',
            responseTimeMs: Date.now() - startTime,
          },
          { status: 400 }
        );
      }

      const rawBase64 = (body.imageBase64 ?? body.image ?? '').trim();
      if (rawBase64) {
        const cleaned = rawBase64.replace(
          /^data:image\/[a-zA-Z0-9.+-]+;base64,/,
          ''
        );
        imageBuffer = Buffer.from(cleaned, 'base64');
      }
      organ = normalizeOrgan(body.organ);
      bypassCache = Boolean(body.bypassCache);
    }

    if (!imageBuffer || imageBuffer.byteLength === 0) {
      return NextResponse.json(
        {
          ok: false,
          status: 'failed',
          identified: false,
          isUncertain: false,
          error:
            'No image provided. Please capture or upload a plant photograph.',
          responseTimeMs: Date.now() - startTime,
        },
        { status: 400 }
      );
    }

    const result = await identifyPlantWithPlantNet({
      imageBuffer,
      organ,
      bypassCache,
    });

    logApiRequest({
      method: 'POST',
      path: '/api/v1/plantnet/identify',
      status: 200,
      userId: session?.userId ?? 'plantnet-guest-scanner',
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const responseTimeMs = Math.max(1, Date.now() - startTime);
    logApiError({
      method: 'POST',
      path: '/api/v1/plantnet/identify',
      error: err instanceof Error ? err.message : 'PlantNet error',
    });

    if (err instanceof PlantNetServiceError) {
      return NextResponse.json(
        {
          ok: false,
          status: 'failed',
          identified: false,
          isUncertain: false,
          message: err.message,
          error: err.message,
          code: err.code,
          responseTimeMs,
        },
        { status: err.statusCode }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        status: 'failed',
        identified: false,
        isUncertain: false,
        message:
          'Unable to complete plant identification right now. Please try again.',
        error:
          'Unable to complete plant identification right now. Please try again.',
        responseTimeMs,
      },
      { status: 500 }
    );
  }
}
