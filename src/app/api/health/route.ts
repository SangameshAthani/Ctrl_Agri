import { NextResponse } from 'next/server';
import { getServerServiceStatus } from '@/lib/env';
import { HealthResponseSchema } from '@/lib/schemas/health';

export async function GET() {
  const payload = HealthResponseSchema.parse({
    ok: true,
    app: 'Ctrl_Agri',
    phase: 'phase-1-architecture-shell',
    timestamp: new Date().toISOString(),
    services: getServerServiceStatus(),
  });

  return NextResponse.json(payload, { status: 200 });
}
