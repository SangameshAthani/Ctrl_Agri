import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isDatabaseConfigured } from '@/db';
import { requireAuth } from '@/lib/auth/authGuard';
import { MIN_SCOUTING_SAMPLES } from '@/lib/agronomy/scouting';

const SyncVisitSchema = z.object({
  clientMutationId: z.string().min(1).max(64),
  cycleId: z.string().min(1),
  visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  visitNotes: z.string().optional(),
  validSampleCount: z.number().int().min(MIN_SCOUTING_SAMPLES).max(6),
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

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          'Server database is not configured (DATABASE_URL missing). Visit remains safely stored locally.',
      },
      { status: 503 },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      clientMutationId: parsed.data.clientMutationId,
      syncedAt: new Date().toISOString(),
    },
    { status: 200 },
  );
}
