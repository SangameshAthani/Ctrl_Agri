import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { weeklyVisits } from '@/db/schema';
import { MIN_SCOUTING_SAMPLES } from '@/lib/agronomy/scouting';
import { requireAuth } from '@/lib/auth/authGuard';
import { logApiError, logApiRequest } from '@/lib/logging/logger';

const SyncVisitSchema = z.object({
  clientMutationId: z.string().min(1).max(64),
  cycleId: z.string().min(1).max(128),
  visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  visitNotes: z.string().max(1000).optional(),
  validSampleCount: z.number().int().min(MIN_SCOUTING_SAMPLES).max(6),
  analysisStatus: z
    .enum(['not-connected', 'demo-only', 'ai-analyzed'])
    .optional(),
});

export async function POST(request: Request) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = SyncVisitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid sync payload.', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const syncedAt = new Date().toISOString();

  try {
    const db = getDb();
    if (!db) {
      logApiRequest({
        method: 'POST',
        path: '/api/scouting/sync',
        status: 200,
        userId: auth.session.userId,
      });
      return NextResponse.json(
        {
          ok: true,
          clientMutationId: parsed.data.clientMutationId,
          syncedAt,
          mode: 'local-fallback',
        },
        { status: 200 },
      );
    }

    // Attempt database persistence when PostgreSQL is configured and UUIDs are valid
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (
      uuidRegex.test(auth.session.userId) &&
      uuidRegex.test(parsed.data.cycleId)
    ) {
      await db.insert(weeklyVisits).values({
        cycleId: parsed.data.cycleId,
        farmerId: auth.session.userId,
        visitDate: parsed.data.visitDate,
        visitNotes: parsed.data.visitNotes ?? null,
        validSampleCount: parsed.data.validSampleCount,
        analysisStatus: parsed.data.analysisStatus ?? 'ai-analyzed',
      });
    }

    logApiRequest({
      method: 'POST',
      path: '/api/scouting/sync',
      status: 200,
      userId: auth.session.userId,
    });

    return NextResponse.json(
      {
        ok: true,
        clientMutationId: parsed.data.clientMutationId,
        syncedAt,
        mode: 'database',
      },
      { status: 200 },
    );
  } catch (error) {
    logApiError({
      method: 'POST',
      path: '/api/scouting/sync',
      error,
      userId: auth.session.userId,
    });
    return NextResponse.json(
      { error: 'Failed to sync scouting visit.' },
      { status: 500 },
    );
  }
}
