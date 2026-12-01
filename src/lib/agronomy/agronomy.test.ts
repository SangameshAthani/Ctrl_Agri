import { describe, expect, it } from 'vitest';
import { calculateDaysAfterSowing } from './das';
import {
  estimateGrowthStage,
  getNextScheduledScoutingDate,
} from './schedules';
import {
  formatAreaWithNormalized,
  normalizeAreaToSqMeters,
  sqMetersToAcres,
  sqMetersToHectares,
} from './units';

describe('area unit normalization', () => {
  it('normalizes acres, guntas, and hectares to square meters', () => {
    const oneAcreSqM = normalizeAreaToSqMeters(1, 'acres');
    const fortyGuntasSqM = normalizeAreaToSqMeters(40, 'guntas');
    const oneHectareSqM = normalizeAreaToSqMeters(1, 'hectares');

    expect(oneAcreSqM).toBeCloseTo(fortyGuntasSqM, 4);
    expect(oneHectareSqM).toBe(10000);
    expect(sqMetersToHectares(10000)).toBe(1);
    expect(sqMetersToAcres(oneAcreSqM)).toBeCloseTo(1, 6);
  });

  it('formats normalized area clearly', () => {
    expect(formatAreaWithNormalized(2.5, 'guntas')).toContain('0.03 ha');
    expect(formatAreaWithNormalized(1, 'hectares')).toContain('2.47 acres');
  });
});

describe('DAS calculation', () => {
  it('calculates exact Days After Sowing between sowing and visit dates', () => {
    const res = calculateDaysAfterSowing('2026-11-01', '2026-11-29');
    expect(res).toEqual({ status: 'valid', das: 28 });
  });

  it('prevents future sowing dates from producing negative DAS', () => {
    const res = calculateDaysAfterSowing('2026-12-10', '2026-11-30');
    expect(res.status).toBe('not-yet-sown');
    if (res.status === 'not-yet-sown') {
      expect(res.daysUntilSowing).toBe(10);
    }
  });

  it('rejects missing or invalid calendar dates', () => {
    expect(calculateDaysAfterSowing('', '2026-11-30').status).toBe('invalid');
    expect(calculateDaysAfterSowing('2026-02-30', '2026-11-30').status).toBe(
      'invalid',
    );
  });
});

describe('growth stage estimate & next scouting date', () => {
  it('returns an estimated stage marked as demo reference', () => {
    const stage = estimateGrowthStage('tomato', 28);
    expect(stage.isEstimate).toBe(true);
    expect(stage.stageLabel).toBe('Vegetative Growth');
    expect(stage.checklist.length).toBeGreaterThan(0);
  });

  it('computes next scouting date 7 days after last report or from sowing', () => {
    expect(
      getNextScheduledScoutingDate('2026-11-01', '2026-11-22', '2026-11-25'),
    ).toBe('2026-11-29');
    expect(
      getNextScheduledScoutingDate('2026-11-25', null, '2026-11-26'),
    ).toBe('2026-12-02');
  });
});
