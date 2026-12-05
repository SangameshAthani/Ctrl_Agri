import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getCropCycles, POST as postCropCycles } from '@/app/api/crop-cycles/route';
import { POST as postScouting } from '@/app/api/scouting/sync/route';
import { POST as postNotifyDeliver } from '@/app/api/notifications/route';
import { POST as postLogin } from '@/app/api/auth/login/route';
import { POST as postRegister } from '@/app/api/auth/register/route';
import { POST as postForgotPassword } from '@/app/api/auth/forgot-password/route';
import { GET as getResetPassword, POST as postResetPassword } from '@/app/api/auth/reset-password/route';
import { POST as postChangePassword } from '@/app/api/auth/change-password/route';
import { signSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import {
  registerAccountInStore,
  createPasswordResetToken,
  clearAllAuthRateLimits,
} from '@/lib/auth/accountStore';

function buildRequest(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    sessionCookie?: string;
  } = {}
): NextRequest {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (options.sessionCookie) {
    headers.set('cookie', `${SESSION_COOKIE_NAME}=${options.sessionCookie}`);
  }
  return new NextRequest(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
}

describe('Authentication, Password Recovery, and Protected API Routes', () => {
  const testContact = `farmer.${Date.now()}@ctrlagri.test`;
  const initialPassword = 'StrongPassword#2026';

  beforeEach(() => {
    clearAllAuthRateLimits();
  });

  it('rejects unauthenticated GET /api/crop-cycles with 401', async () => {
    const req = buildRequest('http://localhost:3000/api/crop-cycles');
    const res = await getCropCycles(req);
    expect(res.status).toBe(401);
  });

  it('allows authenticated GET /api/crop-cycles with valid session cookie', async () => {
    const token = signSessionToken({
      userId: '11111111-1111-1111-1111-111111111111',
      role: 'farmer',
      name: 'Ramesh',
      contactValue: '+919876543210',
    });
    const req = buildRequest('http://localhost:3000/api/crop-cycles', {
      sessionCookie: token,
    });
    const res = await getCropCycles(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data.items)).toBe(true);
  });

  it('rejects POST /api/crop-cycles with missing payload fields', async () => {
    const token = signSessionToken({
      userId: '11111111-1111-1111-1111-111111111111',
      role: 'farmer',
      name: 'Ramesh',
      contactValue: '+919876543210',
    });
    const req = buildRequest('http://localhost:3000/api/crop-cycles', {
      method: 'POST',
      sessionCookie: token,
      body: { farmId: '', cropId: '' },
    });
    const res = await postCropCycles(req);
    expect(res.status).toBe(400);
  });

  it('rejects unauthenticated POST /api/scouting/sync with 401', async () => {
    const req = buildRequest('http://localhost:3000/api/scouting/sync', {
      method: 'POST',
      body: { cropCycleId: 'c1', note: 'Yellow leaves' },
    });
    const res = await postScouting(req);
    expect(res.status).toBe(401);
  });

  it('validates authenticated POST /api/notifications payload and creates notification', async () => {
    const farmerToken = signSessionToken({
      userId: '11111111-1111-1111-1111-111111111111',
      role: 'farmer',
      name: 'Ramesh',
      contactValue: '+919876543210',
    });
    const invalidReq = buildRequest('http://localhost:3000/api/notifications', {
      method: 'POST',
      sessionCookie: farmerToken,
      body: { title: '' },
    });
    const invalidRes = await postNotifyDeliver(invalidReq);
    expect(invalidRes.status).toBe(400);

    const validReq = buildRequest('http://localhost:3000/api/notifications', {
      method: 'POST',
      sessionCookie: farmerToken,
      body: {
        title: 'Rain Alert',
        body: 'Delay foliar spray due to upcoming rainfall.',
      },
    });
    const validRes = await postNotifyDeliver(validReq);
    expect(validRes.status).toBe(201);
    const body = await validRes.json();
    expect(body.item.title).toBe('Rain Alert');
  });

  it('registers a new farmer account via POST /api/auth/register and rejects duplicates with 409', async () => {
    const regReq = buildRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Kaveri Farmer',
        contactMethod: 'email',
        contactValue: testContact,
        password: initialPassword,
        confirmPassword: initialPassword,
        village: 'Srirangapatna',
        district: 'Mandya',
        state: 'Karnataka',
      },
    });

    const regRes = await postRegister(regReq);
    expect(regRes.status).toBe(201);
    const regData = await regRes.json();
    expect(regData.user.contactValue).toBe(testContact);
    expect(regRes.headers.get('set-cookie')).toContain(SESSION_COOKIE_NAME);

    // Duplicate registration should fail with 409
    const dupReq = buildRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Kaveri Farmer Duplicate',
        contactMethod: 'email',
        contactValue: testContact,
        password: initialPassword,
        confirmPassword: initialPassword,
      },
    });
    const dupRes = await postRegister(dupReq);
    expect(dupRes.status).toBe(409);
  });

  it('rejects weak passwords during POST /api/auth/register with 400', async () => {
    const weakReq = buildRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Weak Pw User',
        contactValue: `weak.${Date.now()}@ctrlagri.test`,
        password: '123',
        confirmPassword: '123',
      },
    });
    const weakRes = await postRegister(weakReq);
    expect(weakRes.status).toBe(400);
  });

  it('validates login credentials via POST /api/auth/login (valid, wrong password, unknown account, empty)', async () => {
    const loginContact = `login.${Date.now()}@ctrlagri.test`;
    registerAccountInStore({
      name: 'Basavaraj Patil',
      contactMethod: 'email',
      contactValue: loginContact,
      password: 'FarmPassword2026!',
    });

    // Empty fields -> 400
    const emptyReq = buildRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      body: { contactValue: '', password: '' },
    });
    const emptyRes = await postLogin(emptyReq);
    expect(emptyRes.status).toBe(400);

    // Wrong password -> 401
    const wrongPwReq = buildRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      body: { contactValue: loginContact, password: 'WrongPassword999' },
    });
    const wrongPwRes = await postLogin(wrongPwReq);
    expect(wrongPwRes.status).toBe(401);

    // Unregistered account -> 401
    const unknownReq = buildRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      body: { contactValue: 'nonexistent.farmer@ctrlagri.test', password: 'FarmPassword2026!' },
    });
    const unknownRes = await postLogin(unknownReq);
    expect(unknownRes.status).toBe(401);

    // Valid registered credentials -> 200 + session cookie
    const validReq = buildRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      body: {
        contactValue: loginContact,
        password: 'FarmPassword2026!',
        rememberMe: true,
      },
    });
    const validRes = await postLogin(validReq);
    expect(validRes.status).toBe(200);
    expect(validRes.headers.get('set-cookie')).toContain(SESSION_COOKIE_NAME);
  });

  it('completes forgot-password and reset-password lifecycle and enforces single-use token invalidation', async () => {
    const recoveryContact = `recovery.${Date.now()}@ctrlagri.test`;
    registerAccountInStore({
      name: 'Nandini Gowda',
      contactMethod: 'email',
      contactValue: recoveryContact,
      password: 'OldFarmPassword123!',
    });

    // 1. Forgot password endpoint
    const forgotReq = buildRequest('http://localhost:3000/api/auth/forgot-password', {
      method: 'POST',
      body: { contactValue: recoveryContact },
    });
    const forgotRes = await postForgotPassword(forgotReq);
    expect(forgotRes.status).toBe(200);
    const forgotData = await forgotRes.json();
    expect(forgotData.ok).toBe(true);
    expect(forgotData.expiresInMinutes).toBe(15);

    // Generate a fresh token directly to verify GET & POST /api/auth/reset-password
    const tokenObj = createPasswordResetToken(recoveryContact);
    expect(tokenObj.rawToken).toBeTruthy();
    const rawToken = tokenObj.rawToken!;

    // 2. Verify token status via GET /api/auth/reset-password
    const getVerifyReq = buildRequest(
      `http://localhost:3000/api/auth/reset-password?token=${encodeURIComponent(rawToken)}`
    );
    const getVerifyRes = await getResetPassword(getVerifyReq);
    expect(getVerifyRes.status).toBe(200);
    const verifyData = await getVerifyRes.json();
    expect(verifyData.valid).toBe(true);

    // 3. Reset password via POST /api/auth/reset-password
    const newPassword = 'UpdatedFarmPassword2026!';
    const resetReq = buildRequest('http://localhost:3000/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: rawToken,
        password: newPassword,
        confirmPassword: newPassword,
      },
    });
    const resetRes = await postResetPassword(resetReq);
    expect(resetRes.status).toBe(200);

    // 4. Attempting to reuse the same token must fail with 400 (single-use enforcement)
    const reuseReq = buildRequest('http://localhost:3000/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: rawToken,
        password: 'AnotherPassword2026!',
        confirmPassword: 'AnotherPassword2026!',
      },
    });
    const reuseRes = await postResetPassword(reuseReq);
    expect(reuseRes.status).toBe(400);

    // 5. Login with the newly reset password succeeds
    const loginNewReq = buildRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      body: {
        contactValue: recoveryContact,
        password: newPassword,
      },
    });
    const loginNewRes = await postLogin(loginNewReq);
    expect(loginNewRes.status).toBe(200);
  });

  it('allows authenticated password change via POST /api/auth/change-password and rejects wrong current password', async () => {
    const changeContact = `changepw.${Date.now()}@ctrlagri.test`;
    const reg = registerAccountInStore({
      name: 'Mahesh Kumar',
      contactMethod: 'email',
      contactValue: changeContact,
      password: 'CurrentPassword123!',
    });
    expect(reg.ok).toBe(true);
    if (!reg.ok) return;

    const sessionCookie = signSessionToken({
      userId: reg.account.id,
      role: 'farmer',
      name: reg.account.name,
      contactValue: reg.account.contactValue,
    });

    // Wrong current password -> 401
    const wrongCurrReq = buildRequest('http://localhost:3000/api/auth/change-password', {
      method: 'POST',
      sessionCookie,
      body: {
        currentPassword: 'WrongCurrentPassword!',
        newPassword: 'NextPassword456!',
        confirmPassword: 'NextPassword456!',
      },
    });
    const wrongCurrRes = await postChangePassword(wrongCurrReq);
    expect(wrongCurrRes.status).toBe(401);

    // Correct current password -> 200
    const validChangeReq = buildRequest('http://localhost:3000/api/auth/change-password', {
      method: 'POST',
      sessionCookie,
      body: {
        currentPassword: 'CurrentPassword123!',
        newPassword: 'NextPassword456!',
        confirmPassword: 'NextPassword456!',
      },
    });
    const validChangeRes = await postChangePassword(validChangeReq);
    expect(validChangeRes.status).toBe(200);
  });
});
