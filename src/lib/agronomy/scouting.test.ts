import { describe, expect, it } from 'vitest';
import {
  compareScoutingVisits,
  evaluateImageMetadata,
  validateScoutingBatch,
  type ScoutingSampleItem,
  type ScoutingVisitRecord,
} from './scouting';

function makeSample(
  slot: number,
  status: ScoutingSampleItem['status'],
): ScoutingSampleItem {
  return { slot, status, fileName: `leaf-${slot}.jpg` };
}

describe('scouting batch validation', () => {
  it('blocks incomplete batches with fewer than 5 valid samples', () => {
    const samples = [
      makeSample(1, 'ready'),
      makeSample(2, 'ready'),
      makeSample(3, 'ready'),
      makeSample(4, 'ready'),
      { slot: 5, status: 'empty' as const },
      { slot: 6, status: 'empty' as const },
    ];
    const res = validateScoutingBatch(samples);
    expect(res.canSubmit).toBe(false);
    expect(res.validCount).toBe(4);
  });

  it('blocks batches containing any invalid file', () => {
    const samples = [
      makeSample(1, 'ready'),
      makeSample(2, 'ready'),
      makeSample(3, 'ready'),
      makeSample(4, 'ready'),
      makeSample(5, 'ready'),
      makeSample(6, 'invalid'),
    ];
    const res = validateScoutingBatch(samples);
    expect(res.canSubmit).toBe(false);
    expect(res.invalidCount).toBe(1);
  });

  it('allows 5 or 6 valid samples (including low-quality with warning)', () => {
    const samples = [
      makeSample(1, 'ready'),
      makeSample(2, 'ready'),
      makeSample(3, 'ready'),
      makeSample(4, 'ready'),
      makeSample(5, 'low-quality'),
      { slot: 6, status: 'empty' as const },
    ];
    const res = validateScoutingBatch(samples);
    expect(res.canSubmit).toBe(true);
    expect(res.validCount).toBe(5);
  });
});

describe('image metadata quality evaluation', () => {
  it('rejects non-image files and empty files', () => {
    expect(
      evaluateImageMetadata({ mimeType: 'application/pdf', fileSizeBytes: 1024 })
        .status,
    ).toBe('invalid');
    expect(
      evaluateImageMetadata({ mimeType: 'image/jpeg', fileSizeBytes: 0 }).status,
    ).toBe('invalid');
  });

  it('flags low-resolution images as low-quality and good images as ready', () => {
    expect(
      evaluateImageMetadata({
        mimeType: 'image/jpeg',
        fileSizeBytes: 50_000,
        width: 200,
        height: 180,
      }).status,
    ).toBe('low-quality');

    expect(
      evaluateImageMetadata({
        mimeType: 'image/jpeg',
        fileSizeBytes: 250_000,
        width: 1200,
        height: 900,
      }).status,
    ).toBe('ready');
  });
});

describe('visit comparison & trend labels', () => {
  const baseVisit: ScoutingVisitRecord = {
    id: 'v-2',
    cycleId: 'c-1',
    visitDate: '2026-11-30',
    samples: [],
    validSampleCount: 5,
    analysisStatus: 'not-connected',
    createdAt: '2026-11-30T10:00:00Z',
  };

  it('returns Insufficient data on first visit or when AI is not connected', () => {
    expect(compareScoutingVisits(baseVisit, null).trend).toBe(
      'Insufficient data',
    );
    expect(
      compareScoutingVisits(baseVisit, {
        ...baseVisit,
        id: 'v-1',
        visitDate: '2026-11-23',
      }).trend,
    ).toBe('Insufficient data');
  });

  it('returns Improving, Stable, or Worsening only when comparable scores exist', () => {
    const prev: ScoutingVisitRecord = {
      ...baseVisit,
      id: 'v-1',
      visitDate: '2026-11-23',
      analysisStatus: 'demo-only',
      observedHealthScore: 70,
    };
    const currImproving: ScoutingVisitRecord = {
      ...baseVisit,
      analysisStatus: 'demo-only',
      observedHealthScore: 82,
    };
    const currStable: ScoutingVisitRecord = {
      ...baseVisit,
      analysisStatus: 'demo-only',
      observedHealthScore: 72,
    };
    const currWorsening: ScoutingVisitRecord = {
      ...baseVisit,
      analysisStatus: 'demo-only',
      observedHealthScore: 60,
    };

    expect(compareScoutingVisits(currImproving, prev).trend).toBe('Improving');
    expect(compareScoutingVisits(currStable, prev).trend).toBe('Stable');
    expect(compareScoutingVisits(currWorsening, prev).trend).toBe('Worsening');
  });
});
