import { describe, expect, it } from 'vitest';
import { GET as getAuthMe } from '@/app/api/auth/me/route';
import { GET as getFarms } from '@/app/api/farms/route';
import { POST as presignUpload } from '@/app/api/storage/presign/route';
import { GET as getReviewQueue } from '@/app/api/support/review-queue/route';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth/session';
import { redactObject } from '@/lib/logging/logger';

describe('API route authorization & secret redaction', () => {
  it('rejects unauthenticated requests to protected API routes with 401', async () => {
    const meRes = await getAuthMe(new Request('http://localhost:3000/api/auth/me'));
    expect(meRes.status).toBe(401);

    const farmsRes = await getFarms(new Request('http://localhost:3000/api/farms'));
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
    const farmerToken = signSessionToken({ userId: 'farmer-1', role: 'farmer' });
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
});
