import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { WorkspaceRole } from '@/lib/navigation';

export const SESSION_COOKIE_NAME = 'ctrl_agri_session';

export interface SessionPayload {
  userId: string;
  role: WorkspaceRole;
  exp: number;
}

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
  // Development-only ephemeral fallback when AUTH_SECRET is not yet set
  return 'dev-only-ephemeral-secret-replace-me';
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

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const maxAgeSec = Number(process.env.AUTH_SESSION_MAX_AGE_SECONDS ?? 604800);
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + maxAgeSec,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString(
    'base64url',
  );
  const sig = createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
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
