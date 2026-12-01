import { getDb } from './index';
import { agronomySchedules, cropCycles, farms, users } from './schema';
import { hashPassword } from '../lib/auth/session';

async function runDevSeed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run demo seed in production environment.');
  }

  const db = getDb();
  if (!db) {
    throw new Error('DATABASE_URL must be set to run the development seed.');
  }

  const [farmer] = await db
    .insert(users)
    .values({
      name: 'Demo Farmer (Asha Devi)',
      contactType: 'phone',
      contactValue: '+919876500000',
      passwordHash: hashPassword('demo-farmer-pass'),
      role: 'farmer',
      village: 'Demo Village',
      district: 'Nashik',
      state: 'Maharashtra',
      preferredLanguage: 'en',
    })
    .onConflictDoNothing()
    .returning();

  if (farmer) {
    const [farm] = await db
      .insert(farms)
      .values({
        farmerId: farmer.id,
        name: 'Demo North Plot',
        area: 1.5,
        areaUnit: 'acres',
        areaSqMeters: 6070.28,
      })
      .returning();

    if (farm) {
      await db.insert(cropCycles).values({
        farmId: farm.id,
        farmerId: farmer.id,
        crop: 'tomato',
        variety: 'Arka Rakshak (Demo)',
        sowingDate: '2026-11-02',
        soilType: 'loamy',
        irrigationMethod: 'drip',
      });
    }
  }

  await db
    .insert(agronomySchedules)
    .values({
      crop: 'tomato',
      version: 'demo-schedule-v1.0',
      sourceName: 'Ctrl_Agri Demo Reference',
      reviewedAt: '2026-11-30',
      isApproved: false,
      stagesJson: [],
    })
    .onConflictDoNothing();

  console.info('Development seed completed.');
}

runDevSeed().catch((err) => {
  console.error(err);
  process.exit(1);
});
