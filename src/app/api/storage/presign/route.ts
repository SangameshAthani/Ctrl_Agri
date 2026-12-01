import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/authGuard';
import {
  buildScopedObjectKey,
  createSignedUploadUrl,
  isObjectStorageConfigured,
} from '@/lib/storage/objectStorage';

const PresignRequestSchema = z.object({
  visitId: z.string().min(1).max(64),
  slot: z.number().int().min(1).max(6),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});

export async function POST(request: Request) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = PresignRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid upload request.', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  if (!isObjectStorageConfigured()) {
    return NextResponse.json(
      {
        error:
          'Private object storage is not configured. Set STORAGE_* environment variables.',
      },
      { status: 503 },
    );
  }

  const ext = parsed.data.contentType.split('/')[1] ?? 'jpg';
  const objectKey = buildScopedObjectKey({
    farmerId: auth.session.userId,
    visitId: parsed.data.visitId,
    slot: parsed.data.slot,
    ext,
  });

  const signed = await createSignedUploadUrl({
    objectKey,
    contentType: parsed.data.contentType,
  });

  if (!signed) {
    return NextResponse.json(
      { error: 'Could not generate signed upload URL.' },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      objectKey,
      uploadUrl: signed.url,
      expiresInSeconds: signed.expiresInSeconds,
    },
    { status: 200 },
  );
}
