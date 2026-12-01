import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { farms } from '@/db/schema';
import { assertOwnership, requireAuth } from '@/lib/auth/authGuard';

export async function GET(
  request: Request,
  context: { params: Promise<{ farmId: string }> },
) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { farmId } = await context.params;
  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { error: 'Database not configured (DATABASE_URL missing).' },
      { status: 503 },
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

  return NextResponse.json({ item: farm }, { status: 200 });
}
