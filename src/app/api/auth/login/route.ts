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
  contactValue: z.string().trim().min(3).max(120),
  password: z.string().min(6).max(128),
  role: z.enum(['farmer', 'expert', 'admin']).optional(),
});

function inferFallbackRole(
  contactValue: string,
  explicitRole?: WorkspaceRole,
): WorkspaceRole {
  if (explicitRole) return explicitRole;
  const lower = contactValue.toLowerCase();
  if (
    lower.includes('admin') ||
    lower === 'sangmeshathani6@gmail.com'
  ) {
    return 'admin';
  }
  if (lower.includes('expert') || lower.includes('agronomist')) {
    return 'expert';
  }
  return 'farmer';
}

export async function POST(request: Request) {
  const start = Date.now();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logApiRequest({ method: 'POST', path: '/api/auth/login', status: 400 });
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 },
    );
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    logApiRequest({ method: 'POST', path: '/api/auth/login', status: 400 });
    return NextResponse.json(
      { error: 'Invalid credentials format.', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const db = getDb();
    if (!db) {
      // Seamless local session fallback when DATABASE_URL is not configured
      const role = inferFallbackRole(
        parsed.data.contactValue,
        parsed.data.role,
      );
      const cleanIdSuffix = parsed.data.contactValue
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(-8)
        .toLowerCase();
      const fallbackUserId = `user-${role}-${cleanIdSuffix || 'account'}`;
      const derivedLabel = parsed.data.contactValue.includes('@')
        ? parsed.data.contactValue.split('@')[0]
        : parsed.data.contactValue;
      const fallbackName =
        role === 'admin'
          ? 'Platform Administrator'
          : role === 'expert'
            ? 'Agronomy Expert'
            : derivedLabel || 'Farmer Account';
      const token = signSessionToken({ userId: fallbackUserId, role });

      const response = NextResponse.json(
        {
          user: {
            id: fallbackUserId,
            name: fallbackName,
            role,
            contactValue: parsed.data.contactValue,
          },
          mode: 'local-fallback',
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
        userId: fallbackUserId,
        durationMs: Date.now() - start,
      });
      return response;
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
        mode: 'database',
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
