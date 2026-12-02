import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { notifications } from '@/db/schema';
import { requireAuth } from '@/lib/auth/authGuard';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import { parsePaginationParams } from '@/lib/schemas/pagination';

const CreateNotificationSchema = z.object({
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(2).max(500),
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
      .from(notifications)
      .where(eq(notifications.userId, auth.session.userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);

    logApiRequest({
      method: 'GET',
      path: '/api/notifications',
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
      path: '/api/notifications',
      error,
      userId: auth.session.userId,
    });
    return NextResponse.json(
      { error: 'Failed to load notifications.' },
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

  const parsed = CreateNotificationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid notification payload.', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const db = getDb();
    if (!db) {
      return NextResponse.json(
        {
          item: {
            id: `notif-${Date.now().toString(36)}`,
            userId: auth.session.userId,
            title: parsed.data.title,
            body: parsed.data.body,
            readAt: null,
            createdAt: new Date().toISOString(),
          },
          mode: 'local-fallback',
        },
        { status: 201 },
      );
    }

    const [created] = await db
      .insert(notifications)
      .values({
        userId: auth.session.userId,
        title: parsed.data.title,
        body: parsed.data.body,
      })
      .returning();

    return NextResponse.json(
      { item: created, mode: 'database' },
      { status: 201 },
    );
  } catch (error) {
    logApiError({
      method: 'POST',
      path: '/api/notifications',
      error,
      userId: auth.session.userId,
    });
    return NextResponse.json(
      { error: 'Failed to create notification.' },
      { status: 500 },
    );
  }
}
