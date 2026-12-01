import type { AreaUnit } from '@/types/crop';

/**
 * Standard conversion factors to square meters (canonical internal unit).
 * 1 acre = 4046.8564224 m²
 * 1 gunta = 1/40 acre = 101.17141056 m²
 * 1 hectare = 10,000 m²
 */
const SQUARE_METERS_PER_UNIT: Record<AreaUnit, number> = {
  acres: 4046.8564224,
  guntas: 101.17141056,
  hectares: 10000,
};

export function normalizeAreaToSqMeters(area: number, unit: AreaUnit): number {
  if (!Number.isFinite(area) || area < 0) {
    throw new Error('Land area must be a non-negative finite number.');
  }
  return area * SQUARE_METERS_PER_UNIT[unit];
}

export function sqMetersToHectares(sqMeters: number): number {
  return sqMeters / SQUARE_METERS_PER_UNIT.hectares;
}

export function sqMetersToAcres(sqMeters: number): number {
  return sqMeters / SQUARE_METERS_PER_UNIT.acres;
}

export function formatAreaWithNormalized(area: number, unit: AreaUnit): string {
  const sqMeters = normalizeAreaToSqMeters(area, unit);
  const hectares = sqMetersToHectares(sqMeters);
  if (unit === 'hectares') {
    const acres = sqMetersToAcres(sqMeters);
    return `${area} hectares (${acres.toFixed(2)} acres)`;
  }
  return `${area} ${unit} (${hectares.toFixed(2)} ha normalized)`;
}
