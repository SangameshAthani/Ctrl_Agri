import { NextResponse } from 'next/server';
import type { WorkspaceRole } from '@/lib/navigation';
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type SessionPayload,
} from './session';

function extractCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) {
      return rest.join('=');
    }
  }
  return undefined;
}

export function getSessionFromRequest(request: Request): SessionPayload | null {
  const token = extractCookieValue(
    request.headers.get('cookie'),
    SESSION_COOKIE_NAME,
  );
  return verifySessionToken(token);
}

export type AuthCheckResult =
  | { ok: true; session: SessionPayload }
  | { ok: false; response: NextResponse };

export function requireAuth(request: Request): AuthCheckResult {
  const session = getSessionFromRequest(request);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Authentication required.' },
        { status: 401 },
      ),
    };
  }
  return { ok: true, session };
}

export function requireRole(
  session: SessionPayload,
  allowedRoles: readonly WorkspaceRole[],
): NextResponse | null {
  if (!allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { error: 'Forbidden: insufficient permissions.' },
      { status: 403 },
    );
  }
  return null;
}

export function assertOwnership(
  resourceOwnerId: string,
  session: SessionPayload,
): NextResponse | null {
  if (resourceOwnerId !== session.userId) {
    return NextResponse.json(
      { error: 'Forbidden: you do not have access to this record.' },
      { status: 403 },
    );
  }
  return null;
}
