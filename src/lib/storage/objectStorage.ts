import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const PRESIGN_EXPIRY_SECONDS = 300; // 5 minutes

export function isObjectStorageConfigured(): boolean {
  return Boolean(
    process.env.STORAGE_ENDPOINT &&
      process.env.STORAGE_BUCKET &&
      process.env.STORAGE_ACCESS_KEY_ID &&
      process.env.STORAGE_SECRET_ACCESS_KEY,
  );
}

function getS3Client(): S3Client | null {
  if (!isObjectStorageConfigured()) return null;
  return new S3Client({
    region: process.env.STORAGE_REGION ?? 'auto',
    endpoint: process.env.STORAGE_ENDPOINT,
    credentials: {
      accessKeyId: process.env.STORAGE_ACCESS_KEY_ID!,
      secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY!,
    },
    forcePathStyle: true,
  });
}

export function buildScopedObjectKey(params: {
  farmerId: string;
  visitId: string;
  slot: number;
  ext: string;
}): string {
  const safeExt = params.ext.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'jpg';
  return `farmers/${params.farmerId}/visits/${params.visitId}/slot-${params.slot}.${safeExt}`;
}

export async function createSignedUploadUrl(params: {
  objectKey: string;
  contentType: string;
}): Promise<{ url: string; expiresInSeconds: number } | null> {
  const client = getS3Client();
  const bucket = process.env.STORAGE_BUCKET;
  if (!client || !bucket) return null;

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: params.objectKey,
    ContentType: params.contentType,
  });

  const url = await getSignedUrl(client, command, {
    expiresIn: PRESIGN_EXPIRY_SECONDS,
  });
  return { url, expiresInSeconds: PRESIGN_EXPIRY_SECONDS };
}

export async function createSignedReadUrl(params: {
  objectKey: string;
}): Promise<{ url: string; expiresInSeconds: number } | null> {
  const client = getS3Client();
  const bucket = process.env.STORAGE_BUCKET;
  if (!client || !bucket) return null;

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: params.objectKey,
  });

  const url = await getSignedUrl(client, command, {
    expiresIn: PRESIGN_EXPIRY_SECONDS,
  });
  return { url, expiresInSeconds: PRESIGN_EXPIRY_SECONDS };
}
