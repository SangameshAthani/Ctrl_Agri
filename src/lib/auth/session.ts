import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { NextResponse } from 'next/server';
import type { WorkspaceRole } from '@/lib/navigation';

export const SESSION_COOKIE_NAME = 'ctrl_agri_session';

export interface SessionPayload {
  userId: string;
  role: WorkspaceRole;
  name?: string;
  contactValue?: string;
  exp: number;
  iat?: number;
}

const EPHEMERAL_DEV_SECRET = randomBytes(32).toString('hex');

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'AUTH_SECRET environment variable must be set (min 16 chars) in production.',
    );
  }
  return EPHEMERAL_DEV_SECRET;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, originalHex] = storedHash.split(':');
  if (!salt || !originalHex) return false;
  const derived = scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return timingSafeEqual(derived, original);
}

export function signSessionToken(
  payload: Omit<SessionPayload, 'exp' | 'iat'>,
  maxAgeSecondsOverride?: number,
): string {
  const defaultMaxAge = Number(
    process.env.AUTH_SESSION_MAX_AGE_SECONDS ?? 604800,
  );
  const maxAgeSec =
    typeof maxAgeSecondsOverride === 'number' && maxAgeSecondsOverride > 0
      ? maxAgeSecondsOverride
      : defaultMaxAge;
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload: SessionPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + maxAgeSec,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString(
    'base64url',
  );
  const sig = createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as SessionPayload;
    if (
      !parsed.userId ||
      !parsed.role ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function attachSessionCookie(
  response: NextResponse,
  token: string,
  options?: boolean | { rememberMe?: boolean; requestUrl?: string },
): NextResponse {
  const rememberMe =
    typeof options === 'boolean'
      ? options
      : (options?.rememberMe ?? true);
  const requestUrl =
    typeof options === 'object' && options !== null
      ? options.requestUrl
      : undefined;

  const maxAge = rememberMe
    ? Number(process.env.AUTH_SESSION_MAX_AGE_SECONDS ?? 604800)
    : 86400;

  const isHttps =
    process.env.NODE_ENV === 'production' ||
    Boolean(requestUrl?.startsWith('https://'));

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/',
    maxAge,
    ...(isHttps ? ({ partitioned: true } as Record<string, unknown>) : {}),
  });

  return response;
}

export function clearSessionCookie(
  response: NextResponse,
  requestUrl?: string,
): NextResponse {
  const isHttps =
    process.env.NODE_ENV === 'production' ||
    Boolean(requestUrl?.startsWith('https://'));

  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 0,
  });

  return response;
}
