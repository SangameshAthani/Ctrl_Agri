import { NextResponse } from 'next/server';
import { z } from 'zod';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import {
  MAX_SPECIES_IMAGE_BYTES,
  runMicrosoftSpeciesClassification,
} from '@/lib/ml/microsoftSpeciesClassifier';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/tiff',
  'image/avif',
  'image/heif',
]);

const IdentifyJsonBodySchema = z.object({
  imageBase64: z.string().min(16),
  fileName: z.string().min(1).max(240).optional(),
  mimeType: z.string().min(3).max(80).optional(),
  topK: z.number().int().min(1).max(10).optional(),
});

function decodeBase64ToImageBuffer(rawImageBase64: string): {
  buffer: Buffer;
  detectedMimeType: string | null;
} {
  const trimmed = rawImageBase64.trim();
  const dataUrlMatch = trimmed.match(
    /^data:([a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i
  );

  const detectedMimeType = dataUrlMatch ? dataUrlMatch[1].toLowerCase() : null;
  const base64Payload = (dataUrlMatch ? dataUrlMatch[2] : trimmed).replace(
    /\s+/g,
    ''
  );

  if (!/^[A-Za-z0-9+/=_-]+$/.test(base64Payload)) {
    throw new Error('Invalid base64 image encoding.');
  }

  const buffer = Buffer.from(base64Payload, 'base64');
  return {
    buffer,
    detectedMimeType,
  };
}

export async function POST(request: Request) {
  try {
    const contentType = (
      request.headers.get('content-type') ?? ''
    ).toLowerCase();

    let imageBuffer: Buffer;
    let declaredMimeType = 'image/jpeg';
    let topK = 5;

    if (contentType.includes('multipart/form-data')) {
      let formData: FormData;
      try {
        formData = await request.formData();
      } catch {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error: 'Malformed multipart/form-data upload.',
          },
          { status: 400 }
        );
      }

      const filePart =
        formData.get('file') ??
        formData.get('image') ??
        formData.get('photo');

      if (!filePart || !(filePart instanceof Blob)) {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error:
              'Missing image file in multipart form data. Provide a "file" or "image" field.',
          },
          { status: 400 }
        );
      }

      if (filePart.type && !ALLOWED_MIME_TYPES.has(filePart.type.toLowerCase())) {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error: `Unsupported file type "${filePart.type}". Please upload a JPEG, PNG, or WebP plant photograph.`,
          },
          { status: 400 }
        );
      }

      if (filePart.size === 0) {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error: 'Uploaded image file is empty (0 bytes).',
          },
          { status: 400 }
        );
      }

      if (filePart.size > MAX_SPECIES_IMAGE_BYTES) {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error: `Uploaded image exceeds the ${Math.round(MAX_SPECIES_IMAGE_BYTES / (1024 * 1024))}MB maximum file size limit.`,
          },
          { status: 413 }
        );
      }

      declaredMimeType = filePart.type || 'image/jpeg';
      imageBuffer = Buffer.from(await filePart.arrayBuffer());

      const rawTopK = formData.get('topK');
      if (typeof rawTopK === 'string' && rawTopK.trim()) {
        const parsedTopK = Number(rawTopK);
        if (Number.isInteger(parsedTopK) && parsedTopK >= 1 && parsedTopK <= 10) {
          topK = parsedTopK;
        }
      }
    } else {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error: 'Malformed JSON body in species identification request.',
          },
          { status: 400 }
        );
      }

      const parsed = IdentifyJsonBodySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error:
              'Invalid request payload. Provide imageBase64 (or multipart file upload).',
          },
          { status: 400 }
        );
      }

      if (
        parsed.data.mimeType &&
        !ALLOWED_MIME_TYPES.has(parsed.data.mimeType.toLowerCase())
      ) {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error: `Unsupported file type "${parsed.data.mimeType}". Please upload a JPEG, PNG, or WebP plant photograph.`,
          },
          { status: 400 }
        );
      }

      try {
        const decoded = decodeBase64ToImageBuffer(parsed.data.imageBase64);
        if (
          decoded.detectedMimeType &&
          !ALLOWED_MIME_TYPES.has(decoded.detectedMimeType)
        ) {
          return NextResponse.json(
            {
              ok: false,
              identified: false,
              error: `Unsupported file type "${decoded.detectedMimeType}". Please upload a JPEG, PNG, or WebP plant photograph.`,
            },
            { status: 400 }
          );
        }
        imageBuffer = decoded.buffer;
        declaredMimeType =
          decoded.detectedMimeType || parsed.data.mimeType || 'image/jpeg';
      } catch {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error: 'Invalid base64 image data. Please upload a valid image file.',
          },
          { status: 400 }
        );
      }

      if (imageBuffer.length > MAX_SPECIES_IMAGE_BYTES) {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error: `Uploaded image exceeds the ${Math.round(MAX_SPECIES_IMAGE_BYTES / (1024 * 1024))}MB maximum file size limit.`,
          },
          { status: 413 }
        );
      }

      if (parsed.data.topK) {
        topK = parsed.data.topK;
      }
    }

    if (!ALLOWED_MIME_TYPES.has(declaredMimeType.toLowerCase())) {
      return NextResponse.json(
        {
          ok: false,
          identified: false,
          error: `Unsupported file type "${declaredMimeType}". Please upload a JPEG, PNG, or WebP plant photograph.`,
        },
        { status: 400 }
      );
    }

    let result;
    try {
      result = await runMicrosoftSpeciesClassification({
        imageBuffer,
        topK,
      });
    } catch (validationOrInferenceErr) {
      const msg =
        validationOrInferenceErr instanceof Error
          ? validationOrInferenceErr.message
          : 'Failed to process image';
      if (
        /Invalid or corrupted image|Unsupported image format|resolution is too small|Empty image buffer/i.test(
          msg
        )
      ) {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error: msg,
          },
          { status: 400 }
        );
      }
      if (/exceeds the .* maximum upload limit/i.test(msg)) {
        return NextResponse.json(
          {
            ok: false,
            identified: false,
            error: msg,
          },
          { status: 413 }
        );
      }
      throw validationOrInferenceErr;
    }

    logApiRequest({
      method: 'POST',
      path: '/api/v1/species/identify',
      status: 200,
      userId: 'species-scanner',
    });

    return NextResponse.json(result);
  } catch (error) {
    logApiError({
      method: 'POST',
      path: '/api/v1/species/identify',
      error,
    });
    return NextResponse.json(
      {
        ok: false,
        identified: false,
        error:
          'Microsoft Species Classification service is temporarily unavailable. Please try again.',
      },
      { status: 503 }
    );
  }
}
