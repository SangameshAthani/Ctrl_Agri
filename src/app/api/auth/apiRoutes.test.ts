import { describe, expect, it } from 'vitest';
import { POST as analysisPost } from '@/app/api/analysis/route';
import { POST as loginPost } from '@/app/api/auth/login/route';
import { GET as getAuthMe } from '@/app/api/auth/me/route';
import {
  GET as getCropCycles,
  POST as createCropCycle,
} from '@/app/api/crop-cycles/route';
import { GET as getFarms } from '@/app/api/farms/route';
import { GET as getNotifications } from '@/app/api/notifications/route';
import { POST as syncScouting } from '@/app/api/scouting/sync/route';
import { POST as presignUpload } from '@/app/api/storage/presign/route';
import { GET as getReviewQueue } from '@/app/api/support/review-queue/route';
import { POST as weatherPost } from '@/app/api/weather/route';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth/session';
import { redactObject } from '@/lib/logging/logger';

describe('API route authorization & secret redaction', () => {
  it('rejects unauthenticated requests to protected API routes with 401', async () => {
    const meRes = await getAuthMe(
      new Request('http://localhost:3000/api/auth/me'),
    );
    expect(meRes.status).toBe(401);

    const farmsRes = await getFarms(
      new Request('http://localhost:3000/api/farms'),
    );
    expect(farmsRes.status).toBe(401);

    const presignRes = await presignUpload(
      new Request('http://localhost:3000/api/storage/presign', {
        method: 'POST',
        body: JSON.stringify({
          visitId: 'v1',
          slot: 1,
          contentType: 'image/jpeg',
        }),
      }),
    );
    expect(presignRes.status).toBe(401);
  });

  it('blocks farmer role from support review queue API with 403', async () => {
    const farmerToken = signSessionToken({
      userId: 'farmer-1',
      role: 'farmer',
    });
    const req = new Request('http://localhost:3000/api/support/review-queue', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${farmerToken}` },
    });
    const res = await getReviewQueue(req);
    expect(res.status).toBe(403);
  });

  it('redacts sensitive credential fields before logging', () => {
    const redacted = redactObject({
      userId: 'farmer-1',
      password: 'my-secret-password',
      apiKey: 'sk-12345',
      secretAccessKey: 'aws-secret',
    });
    expect(redacted.userId).toBe('farmer-1');
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.apiKey).toBe('[REDACTED]');
    expect(redacted.secretAccessKey).toBe('[REDACTED]');
  });

  it('validates JSON payloads and returns 400 on malformed JSON across POST endpoints', async () => {
    const badLogin = await loginPost(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: '{invalid-json',
      }),
    );
    expect(badLogin.status).toBe(400);

    const badAnalysis = await analysisPost(
      new Request('http://localhost:3000/api/analysis', {
        method: 'POST',
        body: JSON.stringify({ crop: 'invalid-crop' }),
      }),
    );
    expect(badAnalysis.status).toBe(400);

    const badWeather = await weatherPost(
      new Request('http://localhost:3000/api/weather', {
        method: 'POST',
        body: JSON.stringify({ district: '' }),
      }),
    );
    expect(badWeather.status).toBe(400);
  });

  it('supports authenticated crop-cycles, notifications, and scouting sync endpoints with local fallback', async () => {
    const farmerToken = signSessionToken({
      userId: 'farmer-1',
      role: 'farmer',
    });
    const cookieHeader = { cookie: `${SESSION_COOKIE_NAME}=${farmerToken}` };

    const cyclesRes = await getCropCycles(
      new Request('http://localhost:3000/api/crop-cycles', {
        headers: cookieHeader,
      }),
    );
    expect(cyclesRes.status).toBe(200);

    const createCycleRes = await createCropCycle(
      new Request('http://localhost:3000/api/crop-cycles', {
        method: 'POST',
        headers: { ...cookieHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          farmId: 'demo-farm-1',
          crop: 'tomato',
          sowingDate: '2026-11-02',
        }),
      }),
    );
    expect(createCycleRes.status).toBe(201);

    const notifRes = await getNotifications(
      new Request('http://localhost:3000/api/notifications', {
        headers: cookieHeader,
      }),
    );
    expect(notifRes.status).toBe(200);

    const syncRes = await syncScouting(
      new Request('http://localhost:3000/api/scouting/sync', {
        method: 'POST',
        headers: { ...cookieHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientMutationId: 'mut-1',
          cycleId: 'demo-cycle-tomato-1',
          visitDate: '2026-11-30',
          validSampleCount: 5,
        }),
      }),
    );
    expect(syncRes.status).toBe(200);
  });
});
