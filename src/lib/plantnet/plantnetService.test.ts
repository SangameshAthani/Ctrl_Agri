import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computeFieldTestSummary } from '@/components/scouting/PlantNetFieldTestSection';
import {
  clearPlantNetCache,
  identifyPlantWithPlantNet,
  matchSpeciesToCtrlAgriCrop,
  PLANTNET_UNCERTAIN_MESSAGE,
  PlantNetServiceError,
  validateAndOptimizePlantImage,
} from '@/lib/plantnet/plantnetService';
import type { PlantNetFieldSampleSlot } from '@/lib/plantnet/plantnetTypes';

async function createTestPlantJpegBuffer(color: {
  r: number;
  g: number;
  b: number;
}): Promise<Buffer> {
  return sharp({
    create: {
      width: 320,
      height: 240,
      channels: 3,
      background: color,
    },
  })
    .jpeg({ quality: 85 })
    .toBuffer();
}

describe('Pl@ntNet v2 Botanical Identification Service & Six-Sample Field Test', () => {
  const originalEnvKey = process.env.PLANTNET_API_KEY;

  beforeEach(() => {
    process.env.PLANTNET_API_KEY = 'test-server-only-plantnet-key';
    clearPlantNetCache();
  });

  afterEach(() => {
    process.env.PLANTNET_API_KEY = originalEnvKey;
    vi.restoreAllMocks();
  });

  it('validates and optimizes valid JPEG/PNG images and rejects corrupted files', async () => {
    const validBuf = await createTestPlantJpegBuffer({ r: 34, g: 139, b: 34 });
    const optimized = await validateAndOptimizePlantImage(validBuf);
    expect(optimized.width).toBe(320);
    expect(optimized.height).toBe(240);
    expect(optimized.optimizedBuffer.byteLength).toBeGreaterThan(100);

    await expect(
      validateAndOptimizePlantImage(Buffer.from('not-an-image-payload'))
    ).rejects.toThrow(PlantNetServiceError);
  });

  it('maps scientific and common names to Ctrl_Agri 40 Karnataka crops accurately', () => {
    expect(
      matchSpeciesToCtrlAgriCrop('Solanum lycopersicum', ['Tomato'])
    ).toBe('tomato');
    expect(matchSpeciesToCtrlAgriCrop('Oryza sativa', ['Asian rice'])).toBe(
      'rice'
    );
    expect(matchSpeciesToCtrlAgriCrop('Coffea arabica', ['Arabica coffee'])).toBe(
      'coffee'
    );
    expect(
      matchSpeciesToCtrlAgriCrop('Capsicum annuum', ['Chili pepper'])
    ).toBe('chilli');
    expect(matchSpeciesToCtrlAgriCrop('Mangifera indica', ['Mango'])).toBe(
      'mango'
    );
    expect(
      matchSpeciesToCtrlAgriCrop('Eleusine coracana', ['Finger millet'])
    ).toBe('ragi');
  });

  it('identifies a clear plant image and returns common name, scientific name, family, confidence score, and top matches', async () => {
    const imgBuf = await createTestPlantJpegBuffer({ r: 40, g: 160, b: 55 });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          bestMatch: 'Solanum lycopersicum L.',
          results: [
            {
              score: 0.914,
              species: {
                scientificNameWithoutAuthor: 'Solanum lycopersicum',
                scientificName: 'Solanum lycopersicum L.',
                genus: { scientificNameWithoutAuthor: 'Solanum' },
                family: { scientificNameWithoutAuthor: 'Solanaceae' },
                commonNames: ['Tomato', 'Garden tomato'],
              },
            },
            {
              score: 0.042,
              species: {
                scientificNameWithoutAuthor: 'Solanum tuberosum',
                scientificName: 'Solanum tuberosum L.',
                genus: { scientificNameWithoutAuthor: 'Solanum' },
                family: { scientificNameWithoutAuthor: 'Solanaceae' },
                commonNames: ['Potato'],
              },
            },
            {
              score: 0.019,
              species: {
                scientificNameWithoutAuthor: 'Solanum melongena',
                scientificName: 'Solanum melongena L.',
                genus: { scientificNameWithoutAuthor: 'Solanum' },
                family: { scientificNameWithoutAuthor: 'Solanaceae' },
                commonNames: ['Eggplant'],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await identifyPlantWithPlantNet({ imageBuffer: imgBuf });
    expect(res.ok).toBe(true);
    expect(res.status).toBe('identified');
    expect(res.identified).toBe(true);
    expect(res.commonName).toBe('Tomato');
    expect(res.scientificName).toBe('Solanum lycopersicum');
    expect(res.family).toBe('Solanaceae');
    expect(res.genus).toBe('Solanum');
    expect(res.confidencePct).toBe(91.4);
    expect(res.matches).toHaveLength(3);
    expect(res.matchedCropId).toBe('tomato');
    expect(res.isSupportedByCtrlAgri).toBe(true);
    expect(res.responseTimeMs).toBeGreaterThan(0);
  });

  it('handles non-plant images (Pl@ntNet 404 Species not found) and blurry low-score images gracefully as uncertain', async () => {
    const nonPlantBuf = await createTestPlantJpegBuffer({
      r: 210,
      g: 210,
      b: 210,
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Species not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const nonPlantRes = await identifyPlantWithPlantNet({
      imageBuffer: nonPlantBuf,
      bypassCache: true,
    });
    expect(nonPlantRes.ok).toBe(true);
    expect(nonPlantRes.status).toBe('uncertain');
    expect(nonPlantRes.identified).toBe(false);
    expect(nonPlantRes.isUncertain).toBe(true);
    expect(nonPlantRes.message).toBe(PLANTNET_UNCERTAIN_MESSAGE);

    // Blurry / low-confidence response (< 0.12)
    const blurryBuf = await createTestPlantJpegBuffer({
      r: 100,
      g: 110,
      b: 100,
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [
            {
              score: 0.05,
              species: {
                scientificNameWithoutAuthor: 'Poa annua',
                family: { scientificNameWithoutAuthor: 'Poaceae' },
                commonNames: ['Annual meadow grass'],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const blurryRes = await identifyPlantWithPlantNet({
      imageBuffer: blurryBuf,
      bypassCache: true,
    });
    expect(blurryRes.ok).toBe(true);
    expect(blurryRes.status).toBe('uncertain');
    expect(blurryRes.identified).toBe(false);
    expect(blurryRes.message).toBe(PLANTNET_UNCERTAIN_MESSAGE);
  });

  it('computes 6-sample field test progress (0/6 to 6/6) accurately without counting uncertain or failed samples as completed', () => {
    const slots: PlantNetFieldSampleSlot[] = [
      {
        slotNumber: 1,
        label: 'Sample Plant 01',
        status: 'identified',
        result: {
          ok: true,
          status: 'identified',
          identified: true,
          isUncertain: false,
          message: 'Identified',
          commonName: 'Tomato',
          scientificName: 'Solanum lycopersicum',
          family: 'Solanaceae',
          genus: 'Solanum',
          score: 0.92,
          confidencePct: 92,
          matches: [],
          shortDescription: 'Tomato crop',
          matchedCropId: 'tomato',
          isSupportedByCtrlAgri: true,
          cropMaintenanceInfo: null,
          organUsed: 'auto',
          responseTimeMs: 640,
          analyzedAt: new Date().toISOString(),
        },
      },
      {
        slotNumber: 2,
        label: 'Sample Plant 02',
        status: 'identified',
        result: {
          ok: true,
          status: 'identified',
          identified: true,
          isUncertain: false,
          message: 'Identified',
          commonName: 'Rice',
          scientificName: 'Oryza sativa',
          family: 'Poaceae',
          genus: 'Oryza',
          score: 0.88,
          confidencePct: 88,
          matches: [],
          shortDescription: 'Rice crop',
          matchedCropId: 'rice',
          isSupportedByCtrlAgri: true,
          cropMaintenanceInfo: null,
          organUsed: 'auto',
          responseTimeMs: 720,
          analyzedAt: new Date().toISOString(),
        },
      },
      {
        slotNumber: 3,
        label: 'Sample Plant 03',
        status: 'uncertain',
        result: {
          ok: true,
          status: 'uncertain',
          identified: false,
          isUncertain: true,
          message: PLANTNET_UNCERTAIN_MESSAGE,
          commonName: 'Uncertain',
          scientificName: 'N/A',
          family: 'N/A',
          genus: 'N/A',
          score: 0.04,
          confidencePct: 4,
          matches: [],
          shortDescription: PLANTNET_UNCERTAIN_MESSAGE,
          matchedCropId: null,
          isSupportedByCtrlAgri: false,
          cropMaintenanceInfo: null,
          organUsed: 'auto',
          responseTimeMs: 590,
          analyzedAt: new Date().toISOString(),
        },
      },
      {
        slotNumber: 4,
        label: 'Sample Plant 04',
        status: 'failed',
        errorMessage: 'Network timeout',
      },
      {
        slotNumber: 5,
        label: 'Sample Plant 05',
        status: 'empty',
      },
      {
        slotNumber: 6,
        label: 'Sample Plant 06',
        status: 'empty',
      },
    ];

    const summary = computeFieldTestSummary(slots);
    expect(summary.totalSamples).toBe(6);
    expect(summary.completedCount).toBe(2); // Only 2 identified samples count toward 2/6 completed
    expect(summary.uncertainCount).toBe(1);
    expect(summary.failedCount).toBe(1);
    expect(summary.pendingCount).toBe(2);
    expect(summary.averageResponseTimeMs).toBe(650); // round((640 + 720 + 590) / 3)
  });
});
