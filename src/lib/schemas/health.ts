import { z } from 'zod';

export const ServiceReadinessSchema = z.object({
  database: z.enum(['configured', 'stubbed']),
  objectStorage: z.enum(['configured', 'stubbed']),
  weatherApi: z.enum(['configured', 'demo-fallback']),
  aiAnalysis: z.enum(['configured', 'demo-fallback']).optional(),
});

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
  app: z.string(),
  phase: z.string(),
  timestamp: z.string().datetime(),
  services: ServiceReadinessSchema,
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
