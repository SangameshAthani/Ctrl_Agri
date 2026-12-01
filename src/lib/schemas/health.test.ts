import { describe, expect, it } from 'vitest';
import { HealthResponseSchema } from './health';

describe('HealthResponseSchema', () => {
  it('accepts a valid health payload', () => {
    const sample = {
      ok: true,
      app: 'Ctrl_Agri',
      phase: 'phase-1-architecture-shell',
      timestamp: '2026-11-30T15:00:00.000Z',
      services: {
        database: 'stubbed',
        objectStorage: 'stubbed',
        weatherApi: 'demo-fallback',
      },
    };

    const result = HealthResponseSchema.safeParse(sample);
    expect(result.success).toBe(true);
  });

  it('rejects an invalid service status', () => {
    const invalid = {
      ok: true,
      app: 'Ctrl_Agri',
      phase: 'phase-1-architecture-shell',
      timestamp: '2026-11-30T15:00:00.000Z',
      services: {
        database: 'unknown',
        objectStorage: 'stubbed',
        weatherApi: 'demo-fallback',
      },
    };

    const result = HealthResponseSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});
