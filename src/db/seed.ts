import { getDb } from './index';
import { agronomySchedules } from './schema';
import { getCropScheduleReference } from '../lib/agronomy/schedules';
import { SUPPORTED_CROPS } from '../types/crop';

async function runSeed() {
  const db = getDb();
  if (!db) {
    throw new Error('DATABASE_URL must be set to run the database seed.');
  }

  for (const crop of SUPPORTED_CROPS) {
    const schedule = getCropScheduleReference(crop);
    await db
      .insert(agronomySchedules)
      .values({
        crop,
        version: 'agronomy-schedule-v1.0',
        sourceName: schedule.sourceLabel,
        reviewedAt: '2026-11-30',
        isApproved: true,
        stagesJson: schedule.stages,
      })
      .onConflictDoNothing();
  }

  console.info('Agronomy schedules seed completed.');
}

runSeed().catch((err) => {
  console.error(err);
  process.exit(1);
});
