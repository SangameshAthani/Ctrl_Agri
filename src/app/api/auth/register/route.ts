import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import {
  signSessionToken,
  hashPassword,
  attachSessionCookie,
} from '@/lib/auth/session';
import {
  registerAccountInStore,
  validatePasswordStrength,
  checkAuthRateLimit,
  normalizeContact,
} from '@/lib/auth/accountStore';

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const contactValue = typeof body.contactValue === 'string' ? body.contactValue.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : password;
    const contactMethod: 'phone' | 'email' =
      body.contactMethod === 'email' || contactValue.includes('@') ? 'email' : 'phone';
    const village = typeof body.village === 'string' ? body.village.trim() : '';
    const district = typeof body.district === 'string' ? body.district.trim() : '';
    const state = typeof body.state === 'string' ? body.state.trim() : 'Karnataka';
    const preferredLanguage = typeof body.preferredLanguage === 'string' ? body.preferredLanguage : 'en';

    const clientIp = getClientIp(request);
    const rateCheck = checkAuthRateLimit(`register:${clientIp}`, 10, 15 * 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many registration requests. Please wait ${rateCheck.retryAfterSec} seconds before trying again.`,
          retryAfterSec: rateCheck.retryAfterSec,
        },
        { status: 429 }
      );
    }

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: 'Please enter your full name (at least 2 characters).' },
        { status: 400 }
      );
    }

    const normalizedContact = normalizeContact(contactValue);
    if (!normalizedContact || normalizedContact.length < 5) {
      return NextResponse.json(
        { error: 'Please enter a valid email address or mobile phone number.' },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: 'Passwords do not match. Please re-enter your password.' },
        { status: 400 }
      );
    }

    const strength = validatePasswordStrength(password);
    if (!strength.valid) {
      return NextResponse.json(
        { error: strength.message, strength },
        { status: 400 }
      );
    }

    const db = getDb();
    if (db) {
      const existing = await db
        .select()
        .from(users)
        .where(eq(users.contactValue, contactValue))
        .limit(1);

      if (existing.length > 0) {
        return NextResponse.json(
          { error: 'An account with this email or phone number already exists. Please sign in instead.' },
          { status: 409 }
        );
      }

      const [created] = await db
        .insert(users)
        .values({
          name,
          role: 'farmer',
          contactType: contactMethod,
          contactValue,
          passwordHash: hashPassword(password),
          village,
          district,
          state,
          preferredLanguage,
        })
        .returning();

      // Mirror in fallback store for consistent password-reset token handling
      registerAccountInStore({
        id: created.id,
        name: created.name,
        contactMethod,
        contactValue: created.contactValue,
        password,
        role: 'farmer',
        village: created.village,
        district: created.district,
        state: created.state,
        preferredLanguage: created.preferredLanguage,
      });

      const token = signSessionToken({
        userId: created.id,
        role: 'farmer',
        name: created.name,
        contactValue: created.contactValue,
      });

      const response = NextResponse.json(
        {
          user: {
            id: created.id,
            name: created.name,
            role: created.role,
            contactMethod: created.contactType,
            contactValue: created.contactValue,
            village: created.village,
            district: created.district,
            state: created.state,
            preferredLanguage: created.preferredLanguage,
          },
        },
        { status: 201 }
      );

      return attachSessionCookie(response, token, true);
    }

    const storeResult = registerAccountInStore({
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : undefined,
      name,
      contactMethod,
      contactValue,
      password,
      role: 'farmer',
      village,
      district,
      state,
      preferredLanguage,
    });

    if (!storeResult.ok) {
      return NextResponse.json(
        { error: storeResult.error },
        { status: storeResult.status }
      );
    }

    const { account } = storeResult;
    const token = signSessionToken({
      userId: account.id,
      role: account.role,
      name: account.name,
      contactValue: account.contactValue,
    });

    const response = NextResponse.json(
      {
        user: {
          id: account.id,
          name: account.name,
          role: account.role,
          contactMethod: account.contactMethod,
          contactValue: account.contactValue,
          village: account.village,
          district: account.district,
          state: account.state,
          preferredLanguage: account.preferredLanguage,
        },
      },
      { status: 201 }
    );

    return attachSessionCookie(response, token, true);
  } catch (err) {
    console.error('[POST /api/auth/register] Error:', err);
    return NextResponse.json(
      { error: 'Unable to create your account right now. Please try again.' },
      { status: 500 }
    );
  }
}
