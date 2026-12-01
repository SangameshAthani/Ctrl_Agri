import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { farms } from '@/db/schema';
import { normalizeAreaToSqMeters } from '@/lib/agronomy/units';
import { requireAuth } from '@/lib/auth/authGuard';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import { parsePaginationParams } from '@/lib/schemas/pagination';
import { AREA_UNITS } from '@/types/crop';

const CreateFarmBodySchema = z.object({
  name: z.string().trim().min(2).max(80),
  area: z.number().positive().max(10000),
  areaUnit: z.enum(AREA_UNITS),
});

export async function GET(request: Request) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { limit, offset } = parsePaginationParams(request.url);
    const db = getDb();
    if (!db) {
      return NextResponse.json(
        { error: 'Database not configured (DATABASE_URL missing).' },
        { status: 503 },
      );
    }

    const rows = await db
      .select()
      .from(farms)
      .where(eq(farms.farmerId, auth.session.userId))
      .limit(limit)
      .offset(offset);

    logApiRequest({
      method: 'GET',
      path: '/api/farms',
      status: 200,
      userId: auth.session.userId,
    });

    return NextResponse.json({ items: rows, limit, offset }, { status: 200 });
  } catch (error) {
    logApiError({
      method: 'GET',
      path: '/api/farms',
      error,
      userId: auth.session.userId,
    });
    return NextResponse.json(
      { error: 'Failed to load farms.' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = CreateFarmBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid farm payload.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const db = getDb();
    if (!db) {
      return NextResponse.json(
        { error: 'Database not configured (DATABASE_URL missing).' },
        { status: 503 },
      );
    }

    const areaSqMeters = normalizeAreaToSqMeters(
      parsed.data.area,
      parsed.data.areaUnit,
    );

    const [created] = await db
      .insert(farms)
      .values({
        farmerId: auth.session.userId,
        name: parsed.data.name,
        area: parsed.data.area,
        areaUnit: parsed.data.areaUnit,
        areaSqMeters,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    logApiError({
      method: 'POST',
      path: '/api/farms',
      error,
      userId: auth.session.userId,
    });
    return NextResponse.json(
      { error: 'Failed to create farm.' },
      { status: 500 },
    );
  }
}
