import { desc } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { expertReviews } from '@/db/schema';
import { requireAuth, requireRole } from '@/lib/auth/authGuard';
import { parsePaginationParams } from '@/lib/schemas/pagination';

export async function GET(request: Request) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const roleError = requireRole(auth.session, ['expert', 'admin']);
  if (roleError) return roleError;

  const { limit, offset } = parsePaginationParams(request.url);
  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { error: 'Database not configured (DATABASE_URL missing).' },
      { status: 503 },
    );
  }

  const items = await db
    .select()
    .from(expertReviews)
    .orderBy(desc(expertReviews.createdAt))
    .limit(limit)
    .offset(offset);

  return NextResponse.json({ items, limit, offset }, { status: 200 });
}
