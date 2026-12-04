'use client';

import type {
  PlantNetIdentificationResult,
  PlantNetOrgan,
} from '@/lib/plantnet/plantnetTypes';

export interface CompressedClientImage {
  previewDataUrl: string;
  cleanBase64: string;
  mimeType: string;
  width: number;
  height: number;
  imageHash: string;
}

// Client-side session cache keyed by image fingerprint + organ
const clientScanCache = new Map<string, PlantNetIdentificationResult>();

function computeFastFingerprint(base64: string): string {
  let hash = 2166136261;
  const step = Math.max(1, Math.floor(base64.length / 512));
  for (let i = 0; i < base64.length; i += step) {
    hash ^= base64.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${base64.length}_${(hash >>> 0).toString(16)}`;
}

/**
 * Reads and resizes/compresses an uploaded or camera-captured File on the client
 * before sending it to the backend so upload and Pl@ntNet turnaround are fast.
 */
export async function compressImageForPlantNetClient(
  file: File,
  maxDimensionPx = 1024,
  jpegQuality = 0.82
): Promise<CompressedClientImage> {
  const validTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
  ];
  if (
    file.type &&
    !validTypes.includes(file.type.toLowerCase()) &&
    !file.type.startsWith('image/')
  ) {
    throw new Error(
      'Unsupported file format. Please select a JPEG, PNG, or WebP plant photograph.'
    );
  }

  if (file.size === 0) {
    throw new Error('Selected image file is empty (0 bytes).');
  }

  if (file.size > 15 * 1024 * 1024) {
    throw new Error(
      'Image file exceeds 15 MB. Please select a smaller photograph.'
    );
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  // Downscale on an HTMLCanvasElement in browser environments
  if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
    try {
      const compressed = await new Promise<{
        dataUrl: string;
        width: number;
        height: number;
      }>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const origW = img.naturalWidth || img.width;
          const origH = img.naturalHeight || img.height;
          if (!origW || !origH) {
            reject(new Error('Invalid image dimensions.'));
            return;
          }
          const scale = Math.min(
            1,
            maxDimensionPx / Math.max(origW, origH)
          );
          const targetW = Math.max(1, Math.round(origW * scale));
          const targetH = Math.max(1, Math.round(origH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: rawDataUrl, width: origW, height: origH });
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const outUrl = canvas.toDataURL('image/jpeg', jpegQuality);
          resolve({ dataUrl: outUrl, width: targetW, height: targetH });
        };
        img.onerror = () =>
          reject(
            new Error(
              'Corrupted or unreadable image file. Please select a clear JPEG, PNG, or WebP photograph.'
            )
          );
        img.src = rawDataUrl;
      });

      const cleanBase64 = compressed.dataUrl.replace(
        /^data:image\/[a-zA-Z0-9.+-]+;base64,/,
        ''
      );
      return {
        previewDataUrl: compressed.dataUrl,
        cleanBase64,
        mimeType: 'image/jpeg',
        width: compressed.width,
        height: compressed.height,
        imageHash: computeFastFingerprint(cleanBase64),
      };
    } catch (err) {
      if (
        err instanceof Error &&
        /Corrupted or unreadable/i.test(err.message)
      ) {
        throw err;
      }
      // Fallback to rawDataUrl if canvas fails
    }
  }

  const cleanBase64 = rawDataUrl.replace(
    /^data:image\/[a-zA-Z0-9.+-]+;base64,/,
    ''
  );
  return {
    previewDataUrl: rawDataUrl,
    cleanBase64,
    mimeType: file.type || 'image/jpeg',
    width: 800,
    height: 800,
    imageHash: computeFastFingerprint(cleanBase64),
  };
}

/**
 * Calls POST /api/v1/plantnet/identify with request cancellation and duplicate-image caching.
 */
export async function callPlantNetIdentifyApi(params: {
  cleanBase64: string;
  imageHash?: string;
  organ?: PlantNetOrgan;
  bypassCache?: boolean;
  signal?: AbortSignal;
}): Promise<PlantNetIdentificationResult> {
  const organ = params.organ ?? 'auto';
  const cacheKey = `${
    params.imageHash || computeFastFingerprint(params.cleanBase64)
  }:${organ}`;

  if (!params.bypassCache && clientScanCache.has(cacheKey)) {
    return clientScanCache.get(cacheKey)!;
  }

  const response = await fetch('/api/v1/plantnet/identify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      imageBase64: params.cleanBase64,
      organ,
      bypassCache: Boolean(params.bypassCache),
    }),
    signal: params.signal,
  });

  const data = (await response.json().catch(() => null)) as
    | (PlantNetIdentificationResult & { error?: string })
    | null;

  if (!response.ok || !data || data.ok === false) {
    throw new Error(
      data?.error ||
        data?.message ||
        `Plant identification failed (HTTP ${response.status}). Please try again.`
    );
  }

  if (data.status === 'identified') {
    clientScanCache.set(cacheKey, data);
  }

  return data;
}
