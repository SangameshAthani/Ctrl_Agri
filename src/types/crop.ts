export const SUPPORTED_CROPS = ['tomato', 'rice', 'cotton'] as const;

export type SupportedCrop = (typeof SUPPORTED_CROPS)[number];

export const AREA_UNITS = ['acres', 'guntas', 'hectares'] as const;

export type AreaUnit = (typeof AREA_UNITS)[number];

export const IRRIGATION_METHODS = [
  'drip',
  'furrow',
  'flood',
  'sprinkler',
  'rainfed',
  'unknown',
] as const;

export type IrrigationMethod = (typeof IRRIGATION_METHODS)[number];

export const SOIL_TYPES = [
  'loamy',
  'clay',
  'sandy',
  'black-cotton',
  'red-laterite',
  'alluvial',
  'unknown',
] as const;

export type SoilType = (typeof SOIL_TYPES)[number];

export interface CropMetadata {
  id: SupportedCrop;
  label: string;
  typicalCycleDays: string;
}

export const CROP_CATALOG: readonly CropMetadata[] = [
  { id: 'tomato', label: 'Tomato', typicalCycleDays: '90–120 days (demo reference)' },
  { id: 'rice', label: 'Rice', typicalCycleDays: '110–150 days (demo reference)' },
  { id: 'cotton', label: 'Cotton', typicalCycleDays: '150–180 days (demo reference)' },
];
