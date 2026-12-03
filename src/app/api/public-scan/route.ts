import { GoogleGenAI, Type } from '@google/genai';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getCropMetadataById,
  normalizeCropIdentifier,
} from '@/lib/agronomy-dataset';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import type { ImageQualityFlag } from '@/lib/schemas/aiAnalysis';
import {
  KARNATAKA_CROP_TAXONOMY,
  type PublicPlantScanResult,
} from '@/lib/storage/publicScanSession';
import { SUPPORTED_CROPS, type SupportedCrop } from '@/types/crop';

const PUBLIC_SCAN_GEMINI_MODEL = 'gemini-2.5-flash';
const FALLBACK_GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
const MIN_PLANT_CONFIDENCE_PCT = 35;
const DEFAULT_REJECTION_REASON =
  'No plant or leaf detected in this image. Please upload a clear photo of a crop or leaf.';
const TECHNICAL_ERROR_MESSAGE =
  'AI scanner temporarily unavailable — check API configuration';

const PublicScanRequestSchema = z.object({
  fileName: z.string().min(1).max(240),
  mimeType: z.string().min(3).max(80),
  width: z.number().int().positive().max(12000).optional(),
  height: z.number().int().positive().max(12000).optional(),
  imageBase64: z.string().min(16).max(8_000_000),
});

// Simple per-IP in-memory rate limiter for unauthenticated guest scans
const GUEST_RATE_WINDOW_MS = 60_000;
const MAX_GUEST_SCANS_PER_MINUTE = 25;
const guestRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkGuestRateLimit(ipKey: string): boolean {
  const now = Date.now();
  const bucket = guestRateBuckets.get(ipKey);
  if (!bucket || now >= bucket.resetAt) {
    guestRateBuckets.set(ipKey, {
      count: 1,
      resetAt: now + GUEST_RATE_WINDOW_MS,
    });
    return true;
  }
  if (bucket.count >= MAX_GUEST_SCANS_PER_MINUTE) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function buildNotAPlantResponse(
  analyzedAt: string,
  reason: string = DEFAULT_REJECTION_REASON,
  qualityFlag: ImageQualityFlag = 'non-leaf'
): PublicPlantScanResult {
  return {
    ok: true,
    isPlant: false,
    rejectionReason: reason,
    commonName: '',
    kannadaName: '',
    botanicalName: '',
    confidenceScore: 0,
    matchedCropId: null,
    cropCategory: '',
    imageQualityResult: qualityFlag,
    analyzedAt,
  };
}

/**
 * Strips any `data:image/...;base64,` prefix from the payload and resolves the
 * exact IANA image MIME type (`image/jpeg`, `image/png`, or `image/webp`).
 */
function extractCleanBase64AndMimeType(
  rawImageBase64: string,
  declaredMimeType: string
): { cleanBase64: string; resolvedMimeType: string } {
  const trimmed = rawImageBase64.trim();
  const dataUrlMatch = trimmed.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i
  );

  const rawMime = (dataUrlMatch?.[1] || declaredMimeType || 'image/jpeg')
    .trim()
    .toLowerCase();
  const resolvedMimeType =
    rawMime === 'image/jpg'
      ? 'image/jpeg'
      : rawMime === 'image/png' ||
        rawMime === 'image/webp' ||
        rawMime === 'image/jpeg'
      ? rawMime
      : 'image/jpeg';

  const base64Body = dataUrlMatch ? dataUrlMatch[2] : trimmed;
  const cleanBase64 = base64Body.replace(/\s+/g, '');

  return {
    cleanBase64,
    resolvedMimeType,
  };
}

/**
 * Resolves a canonical Karnataka SupportedCrop ID from Gemini's matchedCropId,
 * commonName, or botanicalName (e.g., "Solanum lycopersicum" -> "tomato").
 */
function resolveCanonicalCropFromVision(params: {
  matchedCropId?: string;
  commonName?: string;
  botanicalName?: string;
}): SupportedCrop | null {
  const { matchedCropId, commonName, botanicalName } = params;

  if (
    matchedCropId &&
    matchedCropId !== 'other' &&
    matchedCropId !== 'none'
  ) {
    const byId = normalizeCropIdentifier(matchedCropId);
    if (byId) return byId;
  }

  if (commonName) {
    const byCommon = normalizeCropIdentifier(commonName);
    if (byCommon) return byCommon;
  }

  if (botanicalName) {
    const byBotanical = normalizeCropIdentifier(botanicalName);
    if (byBotanical) return byBotanical;

    const lowerBotanical = botanicalName.trim().toLowerCase();
    for (const cropId of SUPPORTED_CROPS) {
      const tax = KARNATAKA_CROP_TAXONOMY[cropId];
      const primarySpecies = tax.botanicalName
        .toLowerCase()
        .split('/')[0]
        ?.trim();
      if (
        primarySpecies &&
        (lowerBotanical.includes(primarySpecies) ||
          primarySpecies.includes(lowerBotanical))
      ) {
        return cropId;
      }
    }
  }

  return null;
}

export async function POST(request: Request) {
  const analyzedAt = new Date().toISOString();
  const forwardedFor = request.headers.get('x-forwarded-for');
  const clientIp = forwardedFor?.split(',')[0]?.trim() || 'guest-local';

  if (!checkGuestRateLimit(clientIp)) {
    logApiRequest({
      method: 'POST',
      path: '/api/public-scan',
      status: 429,
      userId: 'guest',
    });
    return NextResponse.json(
      {
        ok: false,
        isPlant: false,
        error:
          'Too many guest plant scans from this connection. Please wait a minute or sign in to your farm account.',
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        isPlant: false,
        error: 'Malformed JSON body in guest plant scan request.',
      },
      { status: 400 }
    );
  }

  const parsed = PublicScanRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        isPlant: false,
        error: 'Invalid image payload. Please upload a valid plant or leaf photo.',
      },
      { status: 400 }
    );
  }

  const { mimeType, imageBase64 } = parsed.data;
  const { cleanBase64, resolvedMimeType } = extractCleanBase64AndMimeType(
    imageBase64,
    mimeType
  );

  if (!cleanBase64 || cleanBase64.length < 16) {
    return NextResponse.json(
      {
        ok: false,
        isPlant: false,
        error: 'Empty or corrupted base64 image data. Please try uploading the photo again.',
      },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    logApiError({
      method: 'POST',
      path: '/api/public-scan',
      error: new Error('Missing GEMINI_API_KEY in environment configuration'),
    });
    return NextResponse.json(
      {
        ok: false,
        error: TECHNICAL_ERROR_MESSAGE,
      },
      { status: 500 }
    );
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const promptText = [
      'Analyze this image. If it shows any real plant, crop, leaf, stem, flower, vegetable, or fruit (including potted plants or garden crops like tomato, chilli, rice, etc.), set isPlant: true and identify its commonName, kannadaName, botanicalName, and confidence (0–100). Only set isPlant: false if the image clearly contains zero plant matter (such as text documents, screenshots, people, vehicles, or blank walls).',
      `When isPlant is true, also match the plant to one of the 40 canonical Karnataka crop IDs if applicable (${SUPPORTED_CROPS.join(', ')}; e.g. "tomato" for Tomato / Solanum lycopersicum), or set matchedCropId to "other" for any other real plant species.`,
      'Return ONLY plant identification fields in the requested JSON format. Do NOT include disease diagnosis or treatment plans.',
    ].join('\n\n');

    const generationConfig = {
      systemInstruction:
        'You are an expert agricultural botanist and plant taxonomist for Ctrl_Agri. Analyze the uploaded image. If it shows any real plant, crop, leaf, stem, flower, vegetable, or fruit (including potted plants, seedlings, or garden crops like tomato, chilli, rice, coffee, etc.), set isPlant: true and identify its commonName, kannadaName, botanicalName, and confidence (0–100). Only set isPlant: false if the image clearly contains zero plant matter (such as text documents, printed/handwritten notes, screenshots, people, vehicles, or blank walls).',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isPlant: {
            type: Type.BOOLEAN,
            description:
              'True if the image shows any real plant, crop, leaf, stem, flower, vegetable, or fruit (including potted or garden plants). False only if the image clearly contains zero plant matter (such as text documents, screenshots, people, vehicles, or blank walls).',
          },
          confidence: {
            type: Type.NUMBER,
            description:
              'Confidence score from 0 to 100 for the plant identification (e.g., 92 for a clear tomato plant). Set to 0 if isPlant is false.',
          },
          commonName: {
            type: Type.STRING,
            description:
              'Common English name of the plant or crop (e.g., "Tomato", "Coffee", "Chilli"). Empty string if isPlant is false.',
          },
          kannadaName: {
            type: Type.STRING,
            description:
              'Kannada name with transliteration (e.g., "ಟೊಮೆಟೊ (Tamate)"). Empty string if isPlant is false.',
          },
          botanicalName: {
            type: Type.STRING,
            description:
              'Scientific / Botanical species name (e.g., "Solanum lycopersicum"). Empty string if isPlant is false.',
          },
          matchedCropId: {
            type: Type.STRING,
            description: `One of the 40 canonical Karnataka crop IDs (${SUPPORTED_CROPS.join(', ')}), "other" for other real plants, or "none" if isPlant is false.`,
          },
          cropCategory: {
            type: Type.STRING,
            description:
              'Agronomic crop category (e.g., "Vegetable", "Plantation", "Cereal", "Fruit", "Spice"). Empty string if isPlant is false.',
          },
          rejectionReason: {
            type: Type.STRING,
            description:
              'If isPlant is false, brief explanation of why the image was rejected (e.g., "No plant or leaf detected — this image shows a text document."). Empty string if isPlant is true.',
          },
          imageQualityResult: {
            type: Type.STRING,
            description:
              'One of: acceptable, blurry, dark, non-leaf, low-resolution',
          },
        },
        required: [
          'isPlant',
          'confidence',
          'commonName',
          'kannadaName',
          'botanicalName',
          'matchedCropId',
          'cropCategory',
          'rejectionReason',
          'imageQualityResult',
        ],
      },
    };

    const contentsPayload = [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: resolvedMimeType,
              data: cleanBase64,
            },
          },
          { text: promptText },
        ],
      },
    ];

    const modelsToTry = [PUBLIC_SCAN_GEMINI_MODEL, ...FALLBACK_GEMINI_MODELS];
    let rawText = '';
    let lastModelError: unknown = null;

    for (const modelName of modelsToTry) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: contentsPayload,
          config: generationConfig,
        });
        rawText = (response.text ?? '').trim();
        if (rawText) {
          break;
        }
      } catch (modelErr) {
        lastModelError = modelErr;
      }
    }

    if (!rawText) {
      throw (
        lastModelError ??
        new Error('Gemini Vision returned an empty response payload')
      );
    }

    // Strip optional markdown code fences if the model wrapped the JSON
    const cleanedJsonText = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const aiJson = JSON.parse(cleanedJsonText) as {
      isPlant?: boolean;
      confidence?: number;
      confidenceScore?: number;
      commonName?: string;
      kannadaName?: string;
      botanicalName?: string;
      matchedCropId?: string;
      cropCategory?: string;
      rejectionReason?: string;
      imageQualityResult?: string;
    };

    const rawConfidence =
      typeof aiJson.confidence === 'number' && Number.isFinite(aiJson.confidence)
        ? aiJson.confidence
        : typeof aiJson.confidenceScore === 'number' &&
          Number.isFinite(aiJson.confidenceScore)
        ? aiJson.confidenceScore
        : 0;

    // Normalize both 0–1 fractional scores and 0–100 percentage scores to 0–100
    const confidencePct =
      rawConfidence > 0 && rawConfidence <= 1
        ? Math.round(rawConfidence * 100)
        : Math.round(Math.max(0, Math.min(100, rawConfidence)));

    const confidenceScore = Number(
      Math.max(0, Math.min(0.99, confidencePct / 100)).toFixed(2)
    );

    const normalizedCrop = resolveCanonicalCropFromVision({
      matchedCropId: aiJson.matchedCropId,
      commonName: aiJson.commonName,
      botanicalName: aiJson.botanicalName,
    });

    const isAcceptedPlant =
      aiJson.isPlant === true &&
      confidencePct >= MIN_PLANT_CONFIDENCE_PCT &&
      Boolean(aiJson.commonName?.trim() || normalizedCrop);

    if (!isAcceptedPlant) {
      const reason =
        aiJson.rejectionReason?.trim() ||
        (aiJson.isPlant === true && confidencePct < MIN_PLANT_CONFIDENCE_PCT
          ? 'Plant visibility confidence is too low (<35%). Please take a clearer, closer photo of the leaf or plant.'
          : DEFAULT_REJECTION_REASON);

      logApiRequest({
        method: 'POST',
        path: '/api/public-scan',
        status: 200,
        userId: 'guest',
      });

      return NextResponse.json(
        buildNotAPlantResponse(analyzedAt, reason, 'non-leaf')
      );
    }

    const canonicalMeta = normalizedCrop
      ? getCropMetadataById(normalizedCrop)
      : null;
    const canonicalTaxonomy = normalizedCrop
      ? KARNATAKA_CROP_TAXONOMY[normalizedCrop]
      : null;

    const validQualities: ImageQualityFlag[] = [
      'acceptable',
      'blurry',
      'dark',
      'low-resolution',
    ];
    const imageQualityResult: ImageQualityFlag = validQualities.includes(
      aiJson.imageQualityResult as ImageQualityFlag
    )
      ? (aiJson.imageQualityResult as ImageQualityFlag)
      : 'acceptable';

    const result: PublicPlantScanResult = {
      ok: true,
      isPlant: true,
      commonName:
        canonicalMeta?.label ??
        (aiJson.commonName?.trim() || 'Identified Plant'),
      kannadaName:
        canonicalTaxonomy?.kannadaName ??
        (aiJson.kannadaName?.trim() || 'ಸಸ್ಯ ಗುರುತಿಸುವಿಕೆ'),
      botanicalName:
        canonicalTaxonomy?.botanicalName ??
        (aiJson.botanicalName?.trim() || 'Botanical species identified'),
      confidenceScore,
      matchedCropId: normalizedCrop,
      cropCategory:
        canonicalMeta?.category ??
        (aiJson.cropCategory?.trim() || 'Botanical Specimen'),
      imageQualityResult,
      analyzedAt,
    };

    logApiRequest({
      method: 'POST',
      path: '/api/public-scan',
      status: 200,
      userId: 'guest',
    });

    return NextResponse.json(result);
  } catch (error) {
    logApiError({
      method: 'POST',
      path: '/api/public-scan',
      error,
    });
    return NextResponse.json(
      {
        ok: false,
        error: TECHNICAL_ERROR_MESSAGE,
      },
      { status: 500 }
    );
  }
}
