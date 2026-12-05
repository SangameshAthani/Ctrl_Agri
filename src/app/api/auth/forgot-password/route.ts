import { NextRequest, NextResponse } from 'next/server';
import {
  createPasswordResetToken,
  checkAuthRateLimit,
  normalizeContact,
} from '@/lib/auth/accountStore';

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}

async function deliverPasswordResetEmail(params: {
  recipientEmail: string;
  farmerName: string;
  resetUrl: string;
}): Promise<{ delivered: boolean; provider: string; error?: string }> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.EMAIL_FROM?.trim() || 'Ctrl_Agri Security <no-reply@ctrlagri.app>';

  if (!resendApiKey) {
    return {
      delivered: false,
      provider: 'unconfigured',
      error: 'Email/SMS provider credentials (RESEND_API_KEY or SMTP_HOST) are not configured in environment variables.',
    };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [params.recipientEmail],
        subject: 'Reset your Ctrl_Agri password',
        html: `
          <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #d7e4d7; border-radius: 16px;">
            <h2 style="color: #1B5E20; margin-top: 0;">Ctrl_Agri Password Reset</h2>
            <p style="color: #2f3e2f; font-size: 15px; line-height: 1.5;">
              Namaskara ${params.farmerName}, we received a request to reset your Ctrl_Agri account password.
            </p>
            <p style="margin: 24px 0;">
              <a href="${params.resetUrl}" style="background-color: #1B5E20; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 10px; font-weight: 700; display: inline-block;">
                Reset My Password
              </a>
            </p>
            <p style="color: #5c6f5c; font-size: 13px;">
              This secure link expires in 15 minutes and can only be used once. If you did not request a password reset, you can safely ignore this message.
            </p>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      return {
        delivered: false,
        provider: 'resend',
        error: `Email provider returned HTTP ${response.status}.`,
      };
    }

    return { delivered: true, provider: 'resend' };
  } catch (err) {
    return {
      delivered: false,
      provider: 'resend',
      error: err instanceof Error ? err.message : 'Email provider request failed.',
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const contactValue = typeof body.contactValue === 'string' ? body.contactValue.trim() : '';

    if (!contactValue || normalizeContact(contactValue).length < 4) {
      return NextResponse.json(
        { error: 'Please enter the email address or phone number linked to your account.' },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request);
    const rateCheck = checkAuthRateLimit(
      `forgot-password:${clientIp}:${normalizeContact(contactValue)}`,
      5,
      15 * 60 * 1000
    );

    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many reset requests. Please wait ${rateCheck.retryAfterSec} seconds before requesting another reset link.`,
          retryAfterSec: rateCheck.retryAfterSec,
        },
        { status: 429 }
      );
    }

    const tokenData = createPasswordResetToken(contactValue);
    const hasEmailProviderConfig = Boolean(
      process.env.RESEND_API_KEY?.trim() || process.env.SMTP_HOST?.trim()
    );

    const origin = request.headers.get('origin') || request.nextUrl.origin || 'http://localhost:3000';
    let emailDelivered = false;
    let deliveryNotice: string | null = null;

    if (tokenData.accountFound && tokenData.rawToken) {
      const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(tokenData.rawToken)}`;
      if (contactValue.includes('@') && hasEmailProviderConfig) {
        const sendResult = await deliverPasswordResetEmail({
          recipientEmail: contactValue,
          farmerName: tokenData.accountName || 'Farmer',
          resetUrl,
        });
        emailDelivered = sendResult.delivered;
        if (!sendResult.delivered) {
          deliveryNotice = sendResult.error || 'Email delivery provider could not send the message.';
        }
      }
    }

    if (!hasEmailProviderConfig) {
      deliveryNotice =
        'Email/SMS delivery provider is not configured (missing RESEND_API_KEY or SMTP_HOST in environment variables). No external email or SMS was dispatched.';
    }

    // Do not leak whether an unknown email exists in the public message,
    // while transparently reporting email provider configuration status.
    const isProduction = process.env.NODE_ENV === 'production' && hasEmailProviderConfig;

    return NextResponse.json({
      ok: true,
      message: hasEmailProviderConfig && emailDelivered
        ? 'If an account matches that email or phone number, a password reset link has been sent and is valid for 15 minutes.'
        : 'Password reset token generated (valid for 15 minutes). External email/SMS dispatch is not configured in this environment.',
      deliveryConfigured: hasEmailProviderConfig,
      emailDelivered,
      missingConfiguration: hasEmailProviderConfig
        ? []
        : ['RESEND_API_KEY', 'EMAIL_FROM', 'SMTP_HOST'],
      deliveryNotice,
      expiresInMinutes: 15,
      previewResetPath:
        !isProduction && tokenData.rawToken
          ? `/reset-password?token=${encodeURIComponent(tokenData.rawToken)}`
          : null,
    });
  } catch (err) {
    console.error('[POST /api/auth/forgot-password] Error:', err);
    return NextResponse.json(
      { error: 'Unable to process password reset request right now. Please try again.' },
      { status: 500 }
    );
  }
}
