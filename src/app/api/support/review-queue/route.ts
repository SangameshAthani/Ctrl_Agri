import { desc } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { expertReviews } from '@/db/schema';
import { requireAuth, requireRole } from '@/lib/auth/authGuard';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import { parsePaginationParams } from '@/lib/schemas/pagination';

const ReviewDecisionSchema = z.object({
  observationId: z.string().trim().min(1).max(128),
  decision: z.enum(['retake', 'continue-care', 'field-visit']),
  notes: z.string().trim().min(2).max(1000),
});

export async function GET(request: Request) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const roleError = requireRole(auth.session, ['expert', 'admin']);
  if (roleError) return roleError;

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

    const items = await db
      .select()
      .from(expertReviews)
      .orderBy(desc(expertReviews.createdAt))
      .limit(limit)
      .offset(offset);

    logApiRequest({
      method: 'GET',
      path: '/api/support/review-queue',
      status: 200,
      userId: auth.session.userId,
    });

    return NextResponse.json(
      { items, limit, offset, mode: 'database' },
      { status: 200 },
    );
  } catch (error) {
    logApiError({
      method: 'GET',
      path: '/api/support/review-queue',
      error,
      userId: auth.session.userId,
    });
    return NextResponse.json(
      { error: 'Failed to load expert review queue.' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const roleError = requireRole(auth.session, ['expert', 'admin']);
  if (roleError) return roleError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 },
    );
  }

  const parsed = ReviewDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid expert review payload.', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const reviewedAt = new Date().toISOString();
    logApiRequest({
      method: 'POST',
      path: '/api/support/review-queue',
      status: 200,
      userId: auth.session.userId,
    });

    return NextResponse.json(
      {
        ok: true,
        review: {
          observationId: parsed.data.observationId,
          reviewerId: auth.session.userId,
          decision: parsed.data.decision,
          status:
            parsed.data.decision === 'retake' ? 'retake-requested' : 'reviewed',
          notes: parsed.data.notes,
          treatmentApproved: parsed.data.decision === 'continue-care',
          reviewedAt,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    logApiError({
      method: 'POST',
      path: '/api/support/review-queue',
      error,
      userId: auth.session.userId,
    });
    return NextResponse.json(
      { error: 'Failed to save expert review.' },
      { status: 500 },
    );
  }
}
