import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { auditEvents, users } from '@/db/schema';
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from '@/lib/auth/session';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import type { WorkspaceRole } from '@/lib/navigation';

const LoginSchema = z.object({
  contactValue: z.string().trim().min(3),
  password: z.string().min(6),
});

export async function POST(request: Request) {
  const start = Date.now();
  try {
    const body = await request.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      logApiRequest({ method: 'POST', path: '/api/auth/login', status: 400 });
      return NextResponse.json(
        { error: 'Invalid credentials format.' },
        { status: 400 },
      );
    }

    const db = getDb();
    if (!db) {
      return NextResponse.json(
        {
          error:
            'Database is not configured yet. Set DATABASE_URL in .env.local to enable server login.',
        },
        { status: 503 },
      );
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.contactValue, parsed.data.contactValue))
      .limit(1);

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      logApiRequest({ method: 'POST', path: '/api/auth/login', status: 401 });
      return NextResponse.json(
        { error: 'Invalid contact or password.' },
        { status: 401 },
      );
    }

    const role = user.role as WorkspaceRole;
    const token = signSessionToken({ userId: user.id, role });

    await db.insert(auditEvents).values({
      actorUserId: user.id,
      action: 'auth.login',
      resourceType: 'user',
      resourceId: user.id,
    });

    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          role,
        },
      },
      { status: 200 },
    );

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: Number(process.env.AUTH_SESSION_MAX_AGE_SECONDS ?? 604800),
    });

    logApiRequest({
      method: 'POST',
      path: '/api/auth/login',
      status: 200,
      userId: user.id,
      durationMs: Date.now() - start,
    });
    return response;
  } catch (error) {
    logApiError({ method: 'POST', path: '/api/auth/login', error });
    return NextResponse.json(
      { error: 'Unable to process login request.' },
      { status: 500 },
    );
  }
}
