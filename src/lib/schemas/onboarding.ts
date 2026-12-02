import { z } from 'zod';
import {
  AREA_UNITS,
  IRRIGATION_METHODS,
  SOIL_TYPES,
  SUPPORTED_CROPS,
} from '@/types/crop';

export const AUTH_CONTACT_TYPES = ['phone', 'email'] as const;
export type AuthContactType = (typeof AUTH_CONTACT_TYPES)[number];

export const PREFERRED_LANGUAGES = [
  { value: 'en', label: 'English (Simple)' },
  { value: 'hi', label: 'Hindi' },
  { value: 'mr', label: 'Marathi' },
  { value: 'te', label: 'Telugu' },
  { value: 'ta', label: 'Tamil' },
  { value: 'kn', label: 'Kannada' },
] as const;

export const OptionalCoordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  capturedAt: z.string(),
});

export const FarmerProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Please enter your name (at least 2 characters).')
      .max(80, 'Name must be 80 characters or fewer.'),
    contactType: z.enum(AUTH_CONTACT_TYPES),
    contactValue: z.string().trim().min(1, 'Please enter your phone or email.'),
    village: z.string().trim().min(2, 'Please enter your village or town.'),
    district: z.string().trim().min(2, 'Please enter your district.'),
    state: z.string().trim().min(2, 'Please enter your state.'),
    preferredLanguage: z.string().min(2, 'Please select a preferred language.'),
    coordinates: OptionalCoordinatesSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.contactType === 'email') {
      const emailCheck = z.string().email().safeParse(data.contactValue);
      if (!emailCheck.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['contactValue'],
          message: 'Please enter a valid email address.',
        });
      }
    } else {
      const digits = data.contactValue.replace(/\D/g, '');
      if (digits.length < 7 || digits.length > 15) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['contactValue'],
          message: 'Please enter a valid phone number (7–15 digits).',
        });
      }
    }
  });

export const FarmSchema = z.object({
  id: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(2, 'Please enter a farm name or nickname.')
    .max(80, 'Farm name must be 80 characters or fewer.'),
  area: z
    .number({ message: 'Please enter a valid land area number.' })
    .positive('Land area must be greater than 0.')
    .max(10000, 'Please enter a realistic land area.'),
  areaUnit: z.enum(AREA_UNITS, {
    message: 'Please choose acres, guntas, or hectares.',
  }),
});

export const CropCycleSchema = z.object({
  id: z.string().min(1),
  farmId: z.string().min(1, 'Please select a farm.'),
  crop: z.enum(SUPPORTED_CROPS, {
    message: 'Please select a supported crop from the Karnataka Agronomy Catalog.',
  }),
  variety: z.string().trim().max(80).optional(),
  sowingDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please enter a valid sowing or transplanting date.'),
  soilType: z.enum(SOIL_TYPES).optional(),
  irrigationMethod: z.enum(IRRIGATION_METHODS).optional(),
  district: z.string().trim().max(80).optional(),
  areaOverride: z.number().positive().max(10000).optional(),
  areaUnitOverride: z.enum(AREA_UNITS).optional(),
  cultivationBlueprint: z.unknown().optional(),
});

export type FarmerProfile = z.infer<typeof FarmerProfileSchema>;
export type FarmRecord = z.infer<typeof FarmSchema>;
export type CropCycleRecord = z.infer<typeof CropCycleSchema>;
