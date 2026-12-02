import { describe, expect, it } from 'vitest';
import {
  buildCropCultivationBlueprint,
  convertAreaToHectaresAndAcres,
  findBestMatchingDiseaseRecord,
  getAgronomyRecordsByCrop,
  getAllKarnatakaAgronomyRecords,
  listAllDatasetCrops,
  normalizeCropIdentifier,
  parseNpkFertilizerGuidance,
} from '@/lib/agronomy-dataset';
import { GeminiCropAnalysisService } from '@/lib/ai/analysisService';
import { SUPPORTED_CROPS } from '@/types/crop';

describe('Ctrl_Agri_Karnataka_Crop_Dataset-v2 Knowledge Base & Agronomy Engine', () => {
  it('parses all 72 records and 26 required fields from Ctrl_Agri_Karnataka_Crop_Dataset-v2.csv', () => {
    const records = getAllKarnatakaAgronomyRecords();
    expect(records).toHaveLength(72);

    const requiredFields = [
      'record_id',
      'crop_name',
      'crop_category',
      'karnataka_regions',
      'season',
      'crop_duration_days',
      'soil_type',
      'optimal_soil_ph',
      'optimal_temp_c',
      'optimal_humidity_pct',
      'disease_name',
      'pathogen_type',
      'causal_agent',
      'affected_plant_parts',
      'visual_symptoms',
      'severity_risk_level',
      'trigger_weather_conditions',
      'chemical_solution_dosage',
      'organic_bio_solution',
      'preventive_measures',
      'irrigation_method',
      'water_requirement_mm',
      'watering_schedule_plan',
      'critical_irrigation_stages',
      'disease_watering_adjustment',
      'npk_fertilizer_guidance',
    ] as const;

    for (const rec of records) {
      for (const field of requiredFields) {
        expect(rec[field], `Record ${rec.record_id} missing field ${field}`).toBeTruthy();
      }
    }

    expect(records[0].record_id).toBe('CA_001');
    expect(records[71].record_id).toBe('CA_072');
  });

  it('normalizes all 42 raw dataset crop names and regional aliases reliably', () => {
    expect(normalizeCropIdentifier('Coffee')).toBe('coffee');
    expect(normalizeCropIdentifier('Coffee (Arabica/Robusta)')).toBe('coffee');
    expect(normalizeCropIdentifier('Arecanut')).toBe('arecanut');
    expect(normalizeCropIdentifier('Arecanut (Betel Nut)')).toBe('arecanut');
    expect(normalizeCropIdentifier('Wheat')).toBe('wheat');
    expect(normalizeCropIdentifier('Wheat (Durum / Bread / Dicoccum)')).toBe('wheat');
    expect(normalizeCropIdentifier('Chilli (Byadgi / Dry Red Chilli)')).toBe('chilli-byadgi');
    expect(normalizeCropIdentifier('Chilli (Green / Guntur / Hybrid Chilli)')).toBe('chilli-green');
    expect(normalizeCropIdentifier("Chilli (Byadgi / Green / Bird's Eye)")).toBe('chilli-birds-eye');
    expect(normalizeCropIdentifier('Rice (Paddy)')).toBe('rice');
    expect(normalizeCropIdentifier('Tur Dal (Red Gram)')).toBe('tur-dal');
    expect(normalizeCropIdentifier('Jasmine (Mallige)')).toBe('jasmine');
    expect(normalizeCropIdentifier('Chrysanthemum (Sevanthi)')).toBe('chrysanthemum');

    // Every single row in the 72-record CSV must resolve to a canonical SupportedCrop
    const records = getAllKarnatakaAgronomyRecords();
    for (const rec of records) {
      const normalized = normalizeCropIdentifier(rec.crop_name);
      expect(normalized, `Failed to normalize ${rec.crop_name}`).not.toBeNull();
      expect(SUPPORTED_CROPS).toContain(normalized);
    }

    const catalog = listAllDatasetCrops();
    expect(catalog).toHaveLength(40);
    for (const item of catalog) {
      expect(item.recordCount).toBeGreaterThanOrEqual(1);
    }
  });

  it('retrieves matching dataset records and scores symptom + weather disease matches', () => {
    const coffeeRecords = getAgronomyRecordsByCrop('Coffee (Arabica/Robusta)');
    expect(coffeeRecords.length).toBeGreaterThanOrEqual(2);
    expect(coffeeRecords.map((r) => r.disease_name)).toContain('Coffee Leaf Rust');

    const match = findBestMatchingDiseaseRecord({
      cropQuery: 'Coffee',
      symptoms: ['orange powdery spore masses on underside of leaves', 'yellowish spots'],
      liveTempC: 23,
      liveHumidityPct: 84,
    });
    expect(match.canonicalCrop).toBe('coffee');
    expect(match.matchedRecord.record_id).toBe('CA_020');
    expect(match.matchedRecord.disease_name).toBe('Coffee Leaf Rust');
    expect(match.matchedRecord.causal_agent).toContain('Hemileia vastatrix');
  });

  it('auto-detects original plant species from an unlabeled scan and returns dataset-grounded diagnosis & bilingual advice', async () => {
    const service = new GeminiCropAnalysisService();

    // Unlabeled scan (crop omitted / 'auto') with filename & visual symptom clues for Coffee Leaf Rust
    const response = await service.analyzeSample({
      crop: 'auto',
      sampleSlot: 1,
      fileName: 'kodagu_coffee_leaf_rust_sample.jpg',
      mimeType: 'image/jpeg',
      width: 1024,
      height: 768,
      symptoms: ['Bright orange powdery spore masses underneath leaf'],
      notes: 'Observed after intermittent monsoon showers in Kodagu estate',
      weatherContext: {
        temperatureC: 23.5,
        relativeHumidityPct: 86,
        windSpeedKmh: 9,
        precipitationMm: 4.2,
        dewPointC: 21.0,
        leafWetnessRisk: 'high',
        locationLabel: 'Kodagu, Karnataka',
      },
    });

    expect(response.ok).toBe(true);
    expect(response.detectedPlant).toBeDefined();
    expect(response.detectedPlant?.cropId).toBe('coffee');
    expect(response.detectedPlant?.wasAutoDetected).toBe(true);
    expect(response.detectedPlant?.identificationConfidence).toBeGreaterThan(0.8);

    expect(response.datasetMatch).toBeDefined();
    expect(response.datasetMatch?.recordId).toBe('CA_020');
    expect(response.datasetMatch?.diseaseName).toBe('Coffee Leaf Rust');
    expect(response.datasetMatch?.causalAgent).toContain('Hemileia vastatrix');
    expect(response.datasetMatch?.organicBioSolution).toContain('Bordeaux mixture');
    expect(response.datasetMatch?.chemicalSolutionDosage).toContain('Hexaconazole');

    expect(response.bilingualSummary?.en).toContain('Coffee');
    expect(response.bilingualSummary?.kn).toContain('Coffee');
  });

  it('scales NPK fertilizer quantities accurately to entered farm acreage and generates a 4-part Cultivation Blueprint', () => {
    const areaConv = convertAreaToHectaresAndAcres(2.5, 'acres');
    expect(areaConv.acres).toBe(2.5);
    expect(areaConv.hectares).toBeCloseTo(1.012, 2);

    // 1. Field crop example: Byadgi Chilli in Haveri (2.5 acres)
    const chilliBlueprint = buildCropCultivationBlueprint({
      crop: 'Byadgi Chilli',
      district: 'Haveri',
      soilType: 'black-cotton',
      irrigationMethod: 'drip',
      sowingDate: '2026-06-15',
      area: 2.5,
      areaUnit: 'acres',
      liveTempC: 27,
      liveHumidityPct: 86,
    });

    expect(chilliBlueprint.cropId).toBe('chilli-byadgi');
    expect(chilliBlueprint.regionalSuitability.isDistrictPrimaryMatch).toBe(true);
    expect(chilliBlueprint.regionalSuitability.isSoilCompatible).toBe(true);
    expect(chilliBlueprint.regionalSuitability.optimalSoilPh).toBe('6.5-7.5');

    // CA_058 NPK guidance: "100:50:50 kg/ha (rainfed); 150:75:75 kg/ha (irrigated)" -> 100:50:50 base per ha
    expect(chilliBlueprint.fertilizerPlan.perHectareTargetKg).toEqual({
      n: 100,
      p: 50,
      k: 50,
    });
    expect(chilliBlueprint.fertilizerPlan.totalForFarmAreaKg.n).toBeCloseTo(101.2, 0);
    expect(chilliBlueprint.fertilizerPlan.splitSchedule).toHaveLength(3);
    expect(chilliBlueprint.diseaseWatchlist.length).toBeGreaterThanOrEqual(2);
    expect(chilliBlueprint.proactivePreventiveTasks.length).toBeGreaterThanOrEqual(4);

    // 2. Plantation crop example with per-palm gram guidance: Coconut in Tumakuru (2 acres)
    const coconutBlueprint = buildCropCultivationBlueprint({
      crop: 'Coconut',
      district: 'Tumakuru',
      soilType: 'red-laterite',
      irrigationMethod: 'drip',
      sowingDate: '2026-05-01',
      area: 2,
      areaUnit: 'acres',
    });

    expect(coconutBlueprint.cropId).toBe('coconut');
    expect(coconutBlueprint.fertilizerPlan.isPerPlantOrTreeGuidance).toBe(true);
    expect(coconutBlueprint.fertilizerPlan.perHectareTargetKg.k).toBeGreaterThan(150);
    expect(coconutBlueprint.bilingualSummary.en).toContain('Coconut');
    expect(coconutBlueprint.bilingualSummary.kn).toContain('Coconut');
  });

  it('parses per-palm/tree NPK gram guidance strings cleanly', () => {
    const arecaPlan = parseNpkFertilizerGuidance(
      '100g N : 40g P2O5 : 140g K2O + 12 kg organic manure per palm/year',
      1,
      'hectares',
      'arecanut'
    );
    expect(arecaPlan.isPerPlantOrTreeGuidance).toBe(true);
    expect(arecaPlan.perHectareTargetKg).toEqual({
      n: 135,
      p: 54,
      k: 189,
    });
  });
});
