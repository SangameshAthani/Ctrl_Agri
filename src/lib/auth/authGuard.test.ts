import { describe, expect, it } from 'vitest';
import {
  assertOwnership,
  requireAuth,
  requireRole,
} from './authGuard';
import {
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from './session';

describe('server-side auth & authorization guards', () => {
  it('returns 401 for unauthenticated requests', () => {
    const req = new Request('http://localhost:3000/api/farms');
    const res = requireAuth(req);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.response.status).toBe(401);
    }
  });

  it('blocks cross-user data access with 403 Forbidden', () => {
    const token = signSessionToken({ userId: 'farmer-1', role: 'farmer' });
    const req = new Request('http://localhost:3000/api/farms/farm-2', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const auth = requireAuth(req);
    expect(auth.ok).toBe(true);
    if (auth.ok) {
      const denied = assertOwnership('farmer-2', auth.session);
      expect(denied?.status).toBe(403);

      const allowed = assertOwnership('farmer-1', auth.session);
      expect(allowed).toBeNull();
    }
  });

  it('separates farmer, expert, and admin permissions', () => {
    const farmerSession = { userId: 'u-1', role: 'farmer' as const, exp: 9999999999 };
    const expertSession = { userId: 'u-2', role: 'expert' as const, exp: 9999999999 };
    const adminSession = { userId: 'u-3', role: 'admin' as const, exp: 9999999999 };

    expect(requireRole(farmerSession, ['expert', 'admin'])?.status).toBe(403);
    expect(requireRole(expertSession, ['expert', 'admin'])).toBeNull();
    expect(requireRole(adminSession, ['expert', 'admin'])).toBeNull();
    expect(requireRole(expertSession, ['admin'])?.status).toBe(403);
  });

  it('hashes and verifies passwords safely with scrypt', () => {
    const hash = hashPassword('field-pass-123');
    expect(verifyPassword('field-pass-123', hash)).toBe(true);
    expect(verifyPassword('wrong-pass', hash)).toBe(false);
  });
});
