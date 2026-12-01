import { describe, expect, it } from 'vitest';
import type { ScoutingVisitRecord } from '@/lib/agronomy/scouting';
import {
  enqueueVisitIdempotent,
  mergeSyncedVisitIdempotent,
  type QueuedScoutingVisit,
} from './syncQueue';

const SAMPLE_VISIT: ScoutingVisitRecord = {
  id: 'visit-123',
  cycleId: 'cycle-1',
  visitDate: '2026-12-01',
  samples: [1, 2, 3, 4, 5].map((slot) => ({
    slot,
    status: 'ready',
    fileName: `leaf-${slot}.jpg`,
  })),
  validSampleCount: 5,
  analysisStatus: 'not-connected',
  createdAt: '2026-12-01T00:00:00.000Z',
};

describe('offline sync queue idempotency', () => {
  it('enqueues a visit once and never creates duplicates for the same ID', () => {
    let queue: QueuedScoutingVisit[] = [];
    queue = enqueueVisitIdempotent(queue, SAMPLE_VISIT);
    queue = enqueueVisitIdempotent(queue, {
      ...SAMPLE_VISIT,
      visitNotes: 'Updated offline note',
    });

    expect(queue).toHaveLength(1);
    expect(queue[0].clientMutationId).toBe('visit-123');
    expect(queue[0].visit.visitNotes).toBe('Updated offline note');
  });

  it('merges synced visits idempotently without duplicating records on retry', () => {
    let visits: ScoutingVisitRecord[] = [];
    visits = mergeSyncedVisitIdempotent(visits, SAMPLE_VISIT);
    visits = mergeSyncedVisitIdempotent(visits, SAMPLE_VISIT);

    expect(visits).toHaveLength(1);
    expect(visits[0].id).toBe('visit-123');
  });
});
