import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { cropCycles } from '@/db/schema';
import { requireAuth } from '@/lib/auth/authGuard';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import { parsePaginationParams } from '@/lib/schemas/pagination';
import {
  IRRIGATION_METHODS,
  SOIL_TYPES,
  SUPPORTED_CROPS,
} from '@/types/crop';

const CreateCropCycleBodySchema = z.object({
  farmId: z.string().trim().min(1).max(128),
  crop: z.enum(SUPPORTED_CROPS),
  variety: z.string().trim().max(80).optional(),
  sowingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  soilType: z.enum(SOIL_TYPES).optional(),
  irrigationMethod: z.enum(IRRIGATION_METHODS).optional(),
});

export async function GET(request: Request) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { limit, offset } = parsePaginationParams(request.url);
    const db = getDb();
    if (!db) {
      return NextResponse.json(
        {
          items: [],
          limit,
          offset,
          mode: 'local-fallback',
        },
        { status: 200 },
      );
    }

    const rows = await db
      .select()
      .from(cropCycles)
      .where(eq(cropCycles.farmerId, auth.session.userId))
      .limit(limit)
      .offset(offset);

    logApiRequest({
      method: 'GET',
      path: '/api/crop-cycles',
      status: 200,
      userId: auth.session.userId,
    });

    return NextResponse.json(
      { items: rows, limit, offset, mode: 'database' },
      { status: 200 },
    );
  } catch (error) {
    logApiError({
      method: 'GET',
      path: '/api/crop-cycles',
      error,
      userId: auth.session.userId,
    });
    return NextResponse.json(
      { error: 'Failed to load crop cycles.' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 },
    );
  }

  const parsed = CreateCropCycleBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid crop cycle payload.', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const db = getDb();
    if (!db) {
      return NextResponse.json(
        {
          item: {
            id: `cycle-${Date.now().toString(36)}`,
            farmerId: auth.session.userId,
            ...parsed.data,
            createdAt: new Date().toISOString(),
          },
          mode: 'local-fallback',
        },
        { status: 201 },
      );
    }

    const [created] = await db
      .insert(cropCycles)
      .values({
        farmId: parsed.data.farmId,
        farmerId: auth.session.userId,
        crop: parsed.data.crop,
        variety: parsed.data.variety ?? null,
        sowingDate: parsed.data.sowingDate,
        soilType: parsed.data.soilType ?? null,
        irrigationMethod: parsed.data.irrigationMethod ?? null,
      })
      .returning();

    return NextResponse.json(
      { item: created, mode: 'database' },
      { status: 201 },
    );
  } catch (error) {
    logApiError({
      method: 'POST',
      path: '/api/crop-cycles',
      error,
      userId: auth.session.userId,
    });
    return NextResponse.json(
      { error: 'Failed to create crop cycle.' },
      { status: 500 },
    );
  }
}
