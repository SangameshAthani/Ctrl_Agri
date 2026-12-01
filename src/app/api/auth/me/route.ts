import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/authGuard';

export async function GET(request: Request) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  return NextResponse.json(
    {
      userId: auth.session.userId,
      role: auth.session.role,
    },
    { status: 200 },
  );
}
