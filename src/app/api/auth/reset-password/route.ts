import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { hashPassword, clearSessionCookie } from '@/lib/auth/session';
import {
  verifyResetTokenStatus,
  consumePasswordResetToken,
  checkAuthRateLimit,
} from '@/lib/auth/accountStore';

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') || '';
  const status = verifyResetTokenStatus(token);

  if (!status.valid) {
    return NextResponse.json(
      {
        valid: false,
        reason: status.reason,
        error:
          status.reason === 'expired'
            ? 'This password reset link has expired. Reset links are valid for 15 minutes.'
            : status.reason === 'used'
            ? 'This password reset link has already been used. Please request a new link if needed.'
            : 'This password reset link is invalid or malformed.',
      },
      { status: 400 }
    );
  }

  return NextResponse.json({
    valid: true,
    reason: 'valid',
    maskedContact: status.maskedContact,
  });
}

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkAuthRateLimit(`reset-password:${clientIp}`, 8, 15 * 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many password reset attempts. Please wait ${rateCheck.retryAfterSec} seconds.`,
          retryAfterSec: rateCheck.retryAfterSec,
        },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!token) {
      return NextResponse.json(
        { error: 'Missing password reset token.' },
        { status: 400 }
      );
    }

    if (!password || !confirmPassword) {
      return NextResponse.json(
        { error: 'Please enter and confirm your new password.' },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: 'Passwords do not match. Please make sure both fields match.' },
        { status: 400 }
      );
    }

    const result = consumePasswordResetToken(token, password);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    // If PostgreSQL is also configured, keep its passwordHash synchronized
    const db = getDb();
    if (db) {
      try {
        await db
          .update(users)
          .set({ passwordHash: hashPassword(password) })
          .where(eq(users.contactValue, result.account.contactValue));
      } catch (dbErr) {
        console.warn('[POST /api/auth/reset-password] DB sync warning:', dbErr);
      }
    }

    const response = NextResponse.json({
      ok: true,
      message: 'Your password has been updated. You can now sign in with your new password.',
    });

    return clearSessionCookie(response);
  } catch (err) {
    console.error('[POST /api/auth/reset-password] Error:', err);
    return NextResponse.json(
      { error: 'Unable to reset your password right now. Please try again.' },
      { status: 500 }
    );
  }
}
