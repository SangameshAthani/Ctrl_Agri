import { GoogleGenAI, Type } from '@google/genai';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildCropCultivationBlueprint,
  normalizeCropIdentifier,
  type CropCultivationBlueprint,
} from '@/lib/agronomy-dataset';
import { GEMINI_VISION_MODEL } from '@/lib/ai/analysisService';
import { logApiError, logApiRequest } from '@/lib/logging/logger';
import { getWeatherProvider } from '@/lib/weather/weatherService';
import { AREA_UNITS, IRRIGATION_METHODS, SOIL_TYPES } from '@/types/crop';

const BlueprintRequestSchema = z.object({
  crop: z.string().min(1),
  district: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  soilType: z.enum(SOIL_TYPES).or(z.string()).optional(),
  irrigationMethod: z.enum(IRRIGATION_METHODS).or(z.string()).optional(),
  sowingDate: z.string().optional(),
  area: z.number().positive().max(10000).default(2),
  areaUnit: z.enum(AREA_UNITS).default('acres'),
  enhanceWithGemini: z.boolean().optional().default(true),
});

export async function POST(request: Request) {
  const start = Date.now();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const parsed = BlueprintRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed for crop blueprint request.',
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const canonicalCrop = normalizeCropIdentifier(data.crop);
  if (!canonicalCrop) {
    return NextResponse.json(
      { error: `Unsupported crop identifier: ${data.crop}` },
      { status: 400 }
    );
  }

  try {
    // 1. Fetch live weather for the farmer's Karnataka district if available
    let liveTempC: number | undefined;
    let liveHumidityPct: number | undefined;
    try {
      const weatherProvider = getWeatherProvider();
      const advisory = await weatherProvider.getAdvisory({
        district: data.district || 'Bengaluru',
        state: data.state || 'Karnataka',
        crop: canonicalCrop,
      });
      if (advisory.current) {
        liveTempC = advisory.current.temperatureC;
        liveHumidityPct = advisory.current.relativeHumidityPct;
      }
    } catch {
      // Proceed with baseline blueprint
    }

    // 2. Build deterministic dataset-grounded blueprint from Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv
    const blueprint: CropCultivationBlueprint = buildCropCultivationBlueprint({
      crop: canonicalCrop,
      district: data.district || 'Karnataka',
      soilType: data.soilType,
      irrigationMethod: data.irrigationMethod,
      sowingDate: data.sowingDate,
      area: data.area,
      areaUnit: data.areaUnit,
      liveTempC,
      liveHumidityPct,
    });

    // 3. Optionally enrich bilingual summary and regional notes via Gemini AI synthesis if API key is present
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && data.enhanceWithGemini) {
      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

        const prompt = [
          `Synthesize a concise, high-impact bilingual (English and Kannada) agronomic executive summary for a farmer in ${blueprint.regionalSuitability.districtProvided}, Karnataka planting ${blueprint.canonicalCropName} on ${data.area} ${data.areaUnit} (${blueprint.fertilizerPlan.areaInHectares} ha).`,
          `Dataset Parameters:`,
          `- Recommended Karnataka Belt: ${blueprint.regionalSuitability.recommendedRegions}`,
          `- Season & Duration: ${blueprint.regionalSuitability.recommendedSeasons} (${blueprint.regionalSuitability.cropDurationDays} days)`,
          `- Soil & Optimal pH: ${blueprint.regionalSuitability.recommendedSoilTypes} (pH ${blueprint.regionalSuitability.optimalSoilPh}) vs Farmer Soil: ${blueprint.regionalSuitability.farmerSoilType}`,
          `- Irrigation: ${blueprint.irrigationPlan.recommendedMethod} (${blueprint.irrigationPlan.waterRequirementMm} mm), Critical Stages: ${blueprint.irrigationPlan.criticalIrrigationStages.join(', ')}`,
          `- Scaled NPK Total for ${data.area} ${data.areaUnit}: ${blueprint.fertilizerPlan.totalForFarmAreaKg.n} kg N, ${blueprint.fertilizerPlan.totalForFarmAreaKg.p} kg P, ${blueprint.fertilizerPlan.totalForFarmAreaKg.k} kg K (${blueprint.fertilizerPlan.rawDatasetGuidance})`,
          `- Key Karnataka Diseases to Prevent: ${blueprint.diseaseWatchlist.map((d) => `${d.diseaseName} (${d.triggerWeatherConditions})`).join('; ')}`,
        ].join('\n');

        const aiRes = await ai.models.generateContent({
          model: GEMINI_VISION_MODEL,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                en: { type: Type.STRING },
                kn: { type: Type.STRING },
                extraRegionalTip: { type: Type.STRING },
              },
              required: ['en', 'kn'],
            },
          },
        });

        const text = (aiRes.text ?? '').trim();
        if (text) {
          const synth = JSON.parse(text) as {
            en?: string;
            kn?: string;
            extraRegionalTip?: string;
          };
          if (synth.en && synth.kn) {
            blueprint.bilingualSummary = {
              en: synth.en.trim(),
              kn: synth.kn.trim(),
            };
          }
          if (synth.extraRegionalTip) {
            blueprint.regionalSuitability.adjustmentsAndNotes.push(
              synth.extraRegionalTip.trim()
            );
          }
        }
      } catch {
        // Keep dataset-generated bilingual summary on timeout/error
      }
    }

    logApiRequest({
      method: 'POST',
      path: '/api/crop-cycles/analyze',
      status: 200,
      durationMs: Date.now() - start,
    });

    return NextResponse.json({ ok: true, blueprint }, { status: 200 });
  } catch (error) {
    logApiError({ method: 'POST', path: '/api/crop-cycles/analyze', error });
    return NextResponse.json(
      { error: 'Failed to generate crop cultivation blueprint.' },
      { status: 500 }
    );
  }
}
