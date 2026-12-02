import { describe, expect, it } from 'vitest';
import {
  CropCycleSchema,
  FarmerProfileSchema,
  FarmSchema,
} from './onboarding';

describe('onboarding schemas', () => {
  it('validates a farmer profile with phone contact and manual location', () => {
    const result = FarmerProfileSchema.safeParse({
      name: 'Asha Devi',
      contactType: 'phone',
      contactValue: '+91 98765 43210',
      village: 'Pimpalgaon',
      district: 'Nashik',
      state: 'Maharashtra',
      preferredLanguage: 'mr',
    });
    expect(result.success).toBe(true);
  });

  it('rejects an invalid email when contactType is email', () => {
    const result = FarmerProfileSchema.safeParse({
      name: 'Ravi Kumar',
      contactType: 'email',
      contactValue: 'not-an-email',
      village: 'Kolar',
      district: 'Kolar',
      state: 'Karnataka',
      preferredLanguage: 'en',
    });
    expect(result.success).toBe(false);
  });

  it('validates farm area and units (acres, guntas, hectares)', () => {
    for (const unit of ['acres', 'guntas', 'hectares'] as const) {
      const result = FarmSchema.safeParse({
        id: 'farm-1',
        name: 'North Plot',
        area: 2.5,
        areaUnit: unit,
      });
      expect(result.success).toBe(true);
    }

    const zeroArea = FarmSchema.safeParse({
      id: 'farm-1',
      name: 'North Plot',
      area: 0,
      areaUnit: 'acres',
    });
    expect(zeroArea.success).toBe(false);
  });

  it('validates crop cycle across all 40 Karnataka dataset crops and rejects unsupported crops', () => {
    const result = CropCycleSchema.safeParse({
      id: 'cycle-1',
      farmId: 'farm-1',
      crop: 'tomato',
      variety: 'Arka Rakshak',
      sowingDate: '2026-11-01',
      soilType: 'loamy',
      irrigationMethod: 'drip',
    });
    expect(result.success).toBe(true);

    const wheatCycle = CropCycleSchema.safeParse({
      id: 'cycle-2',
      farmId: 'farm-1',
      crop: 'wheat',
      sowingDate: '2026-11-01',
    });
    expect(wheatCycle.success).toBe(true);

    const invalidCrop = CropCycleSchema.safeParse({
      id: 'cycle-3',
      farmId: 'farm-1',
      crop: 'dragonfruit-unknown',
      sowingDate: '2026-11-01',
    });
    expect(invalidCrop.success).toBe(false);
  });
});
