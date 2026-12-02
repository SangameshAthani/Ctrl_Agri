import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { farms } from '@/db/schema';
import { normalizeAreaToSqMeters } from '@/lib/agronomy/units';
import { assertOwnership, requireAuth } from '@/lib/auth/authGuard';
import { logApiError } from '@/lib/logging/logger';

export async function GET(
  request: Request,
  context: { params: Promise<{ farmId: string }> },
) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { farmId } = await context.params;
    const db = getDb();
    if (!db) {
      return NextResponse.json(
        {
          item: {
            id: farmId,
            farmerId: auth.session.userId,
            name: 'Registered Farm Plot',
            area: 1,
            areaUnit: 'acres',
            areaSqMeters: normalizeAreaToSqMeters(1, 'acres'),
          },
          mode: 'local-fallback',
        },
        { status: 200 },
      );
    }

    const [farm] = await db
      .select()
      .from(farms)
      .where(eq(farms.id, farmId))
      .limit(1);

    if (!farm) {
      return NextResponse.json({ error: 'Farm not found.' }, { status: 404 });
    }

    const ownershipError = assertOwnership(farm.farmerId, auth.session);
    if (ownershipError) return ownershipError;

    return NextResponse.json({ item: farm, mode: 'database' }, { status: 200 });
  } catch (error) {
    logApiError({
      method: 'GET',
      path: '/api/farms/[farmId]',
      error,
      userId: auth.session.userId,
    });
    return NextResponse.json(
      { error: 'Failed to load farm details.' },
      { status: 500 },
    );
  }
}
