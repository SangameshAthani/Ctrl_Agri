'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/ui/AppShell';
import { AgriFeatureIcon } from '@/components/ui/CropVisuals';

interface TokenVerificationState {
  loading: boolean;
  valid: boolean;
  reason?: 'valid' | 'invalid' | 'expired' | 'used';
  maskedContact?: string;
  error?: string;
}

const COMMON_WEAK = new Set([
  'password',
  'password123',
  '12345678',
  '123456789',
  'qwerty123',
  'farmer123',
  'ctrlagri',
  'admin123',
]);

function evaluateClientPasswordStrength(password: string) {
  const minLength = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasUpperOrSpecial = /[A-Z]/.test(password) || /[^a-zA-Z0-9]/.test(password);
  const notCommon = password.length > 0 && !COMMON_WEAK.has(password.toLowerCase().trim());

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (password.length > 0) {
    let pts = 0;
    if (minLength) pts += 1;
    if (hasLetter && hasNumber) pts += 1;
    if (hasUpperOrSpecial) pts += 1;
    if (password.length >= 12 && notCommon) pts += 1;
    score = (notCommon ? Math.max(1, pts) : 1) as 0 | 1 | 2 | 3 | 4;
  }

  const label =
    score === 4 ? 'Strong' : score === 3 ? 'Good' : score === 2 ? 'Fair' : 'Weak';

  return {
    score,
    label,
    checks: {
      minLength,
      hasLetterAndNumber: hasLetter && hasNumber,
      hasUpperOrSpecial,
      notCommon,
    },
    isValid: minLength && hasLetter && hasNumber && notCommon,
  };
}

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [tokenState, setTokenState] = useState<TokenVerificationState>({
    loading: true,
    valid: false,
  });

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function checkToken() {
      if (!token) {
        setTokenState({
          loading: false,
          valid: false,
          reason: 'invalid',
          error: 'No password reset token was provided in the link.',
        });
        return;
      }

      try {
        const res = await fetch(`/api/auth/reset-password?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (cancelled) return;

        if (!res.ok || !data.valid) {
          setTokenState({
            loading: false,
            valid: false,
            reason: data.reason || 'invalid',
            error: data.error || 'This password reset link is invalid or has expired.',
          });
        } else {
          setTokenState({
            loading: false,
            valid: true,
            reason: 'valid',
            maskedContact: data.maskedContact,
          });
        }
      } catch {
        if (!cancelled) {
          setTokenState({
            loading: false,
            valid: false,
            reason: 'invalid',
            error: 'Unable to verify your reset token right now. Please try again.',
          });
        }
      }
    }

    checkToken();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const strength = useMemo(() => evaluateClientPasswordStrength(password), [password]);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!strength.isValid) {
      setErrorMessage('Please choose a password with at least 8 characters including letters and numbers.');
      return;
    }

    if (!passwordsMatch) {
      setErrorMessage('Passwords do not match. Please check both password fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          password,
          confirmPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Unable to reset password. The link may have expired.');
        setIsSubmitting(false);
        return;
      }

      setResetComplete(true);
      setTimeout(() => {
        router.push('/sign-in?reset=success');
      }, 1800);
    } catch {
      setErrorMessage('Network error while resetting your password. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto py-4 sm:py-10 px-2">
      <div className="mb-4">
        <Link
          href="/sign-in"
          className="inline-flex items-center gap-2 text-xs font-extrabold text-[#1B5E20] bg-white hover:bg-[#E8F5E9] border border-[#D5E3D5] px-3.5 py-2 rounded-xl transition-all"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Login
        </Link>
      </div>

      <div className="bg-white rounded-3xl border border-[#D5E3D5] shadow-xl overflow-hidden">
        {/* Top Banner */}
        <div className="relative h-32 bg-[#1B5E20] overflow-hidden flex items-center px-6 sm:px-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/agri/hero_farm_canopy.jpg"
            alt="Farm canopy"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D3311]/90 to-[#1B5E20]/75" />
          <div className="relative z-10 flex items-center gap-3.5 text-white">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
              <AgriFeatureIcon type="shield" className="w-6 h-6 text-[#A5D6A7]" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#A5D6A7] block">
                Account Security
              </span>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                Create a New Password
              </h1>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {tokenState.loading ? (
            <div className="py-10 text-center space-y-3">
              <span className="inline-block w-7 h-7 rounded-full border-3 border-[#1B5E20] border-t-transparent animate-spin" />
              <p className="text-xs font-extrabold text-[#526652]">
                Verifying your password reset token...
              </p>
            </div>
          ) : resetComplete ? (
            <div className="py-6 text-center space-y-4 animate-fadeIn">
              <div className="w-14 h-14 rounded-2xl bg-[#E8F5E9] text-[#1B5E20] flex items-center justify-center mx-auto border border-[#81C784]">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-xl font-black text-[#1A2E1A]">
                Password Reset Complete!
              </h2>
              <p className="text-xs font-medium text-[#526652] max-w-sm mx-auto">
                Your single-use reset token has been invalidated and your new password is active. Redirecting you to login...
              </p>
              <Link
                href="/sign-in?reset=success"
                className="inline-flex items-center justify-center px-6 py-3.5 rounded-2xl bg-[#1B5E20] text-white text-xs font-extrabold shadow-md hover:bg-[#144718]"
              >
                Continue to Login Now →
              </Link>
            </div>
          ) : !tokenState.valid ? (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-[#FFEBEE] border border-[#EF9A9A] text-[#C62828]">
                <div className="flex items-start gap-3">
                  <svg className="w-6 h-6 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
                  </svg>
                  <div>
                    <h2 className="text-sm font-black">
                      {tokenState.reason === 'expired'
                        ? 'Reset Link Expired'
                        : tokenState.reason === 'used'
                        ? 'Reset Link Already Used'
                        : 'Invalid Reset Link'}
                    </h2>
                    <p className="text-xs font-medium mt-1 leading-relaxed">
                      {tokenState.error}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  href="/forgot-password"
                  className="flex-1 py-3.5 px-5 bg-[#1B5E20] hover:bg-[#144718] text-white font-extrabold rounded-2xl text-xs text-center shadow-sm"
                >
                  Request New Reset Link
                </Link>
                <Link
                  href="/sign-in"
                  className="py-3.5 px-5 bg-[#F4F8F4] hover:bg-[#E8F5E9] text-[#1A2E1A] font-extrabold rounded-2xl text-xs text-center border border-[#D5E3D5]"
                >
                  Return to Login
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {tokenState.maskedContact && (
                <div className="p-3 rounded-xl bg-[#F4F8F4] border border-[#D5E3D5] text-xs font-bold text-[#1B5E20]">
                  Resetting password for account: <span className="font-black">{tokenState.maskedContact}</span>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="p-4 rounded-2xl bg-[#FFEBEE] border border-[#EF9A9A] text-[#C62828] text-xs font-bold"
                >
                  {errorMessage}
                </div>
              )}

              {/* New Password */}
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                >
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters with letters & numbers"
                    className="w-full pl-4 pr-20 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:border-[#1B5E20] focus:ring-4 focus:ring-[#1B5E20]/15 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-1.5 right-2 px-3 rounded-xl text-xs font-extrabold text-[#1B5E20] hover:bg-[#E8F5E9]"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {/* Confirm New Password */}
              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="confirm-new-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full pl-4 pr-20 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:border-[#1B5E20] focus:ring-4 focus:ring-[#1B5E20]/15 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute inset-y-1.5 right-2 px-3 rounded-xl text-xs font-extrabold text-[#1B5E20] hover:bg-[#E8F5E9]"
                  >
                    {showConfirmPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {/* Real Password Strength Indicator */}
              <div className="p-4 rounded-2xl bg-[#F9FBF9] border border-[#D5E3D5] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#1A2E1A]">
                    Password Strength
                  </span>
                  <span
                    className={`text-xs font-black px-2.5 py-0.5 rounded-md ${
                      strength.score >= 3
                        ? 'bg-[#E8F5E9] text-[#1B5E20]'
                        : strength.score === 2
                        ? 'bg-[#FFF8E1] text-[#E65100]'
                        : 'bg-[#FFEBEE] text-[#C62828]'
                    }`}
                  >
                    {password.length === 0 ? 'Enter password' : strength.label}
                  </span>
                </div>

                {/* 4-segment visual bar */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={`h-2 rounded-full transition-all duration-200 ${
                        strength.score >= level
                          ? strength.score >= 3
                            ? 'bg-[#2E7D32]'
                            : strength.score === 2
                            ? 'bg-[#F57C00]'
                            : 'bg-[#D32F2F]'
                          : 'bg-[#E2ECE2]'
                      }`}
                    />
                  ))}
                </div>

                {/* Rule Checklist */}
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-bold">
                  <li className={strength.checks.minLength ? 'text-[#1B5E20]' : 'text-[#6E826E]'}>
                    {strength.checks.minLength ? '✓' : '○'} At least 8 characters
                  </li>
                  <li className={strength.checks.hasLetterAndNumber ? 'text-[#1B5E20]' : 'text-[#6E826E]'}>
                    {strength.checks.hasLetterAndNumber ? '✓' : '○'} Contains letters & numbers
                  </li>
                  <li className={strength.checks.hasUpperOrSpecial ? 'text-[#1B5E20]' : 'text-[#6E826E]'}>
                    {strength.checks.hasUpperOrSpecial ? '✓' : '○'} Uppercase letter or symbol
                  </li>
                  <li className={passwordsMatch ? 'text-[#1B5E20]' : 'text-[#6E826E]'}>
                    {passwordsMatch ? '✓' : '○'} Both passwords match
                  </li>
                </ul>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !strength.isValid || !passwordsMatch}
                className="w-full py-4 px-6 bg-[#1B5E20] hover:bg-[#144718] text-white font-extrabold rounded-2xl text-sm shadow-md transition-all duration-200 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <span>Save New Password</span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="max-w-md mx-auto py-16 text-center text-sm font-bold text-[#526652]">
            Loading password reset...
          </div>
        }
      >
        <ResetPasswordContent />
      </Suspense>
    </AppShell>
  );
}
