'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/ui/AppShell';
import { AgriFeatureIcon } from '@/components/ui/CropVisuals';

interface ForgotPasswordResult {
  ok: boolean;
  message: string;
  deliveryConfigured: boolean;
  emailDelivered: boolean;
  missingConfiguration?: string[];
  deliveryNotice?: string | null;
  expiresInMinutes: number;
  previewResetPath?: string | null;
}

export default function ForgotPasswordPage() {
  const [contactValue, setContactValue] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<ForgotPasswordResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);
    setServerError(null);

    const trimmed = contactValue.trim();
    if (!trimmed) {
      setFieldError('Please enter your registered email address or mobile phone number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactValue: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || 'Unable to process your request right now. Please try again.');
      } else {
        setResult(data);
      }
    } catch {
      setServerError('Network error while contacting server. Please check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-lg mx-auto py-4 sm:py-10 px-2">
        {/* Back to Login */}
        <div className="mb-4">
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-2 text-xs font-extrabold text-[#1B5E20] bg-white hover:bg-[#E8F5E9] border border-[#D5E3D5] px-3.5 py-2 rounded-xl transition-all duration-200"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Login
          </Link>
        </div>

        <div className="bg-white rounded-3xl border border-[#D5E3D5] shadow-xl overflow-hidden">
          {/* Top Agricultural Banner */}
          <div className="relative h-32 bg-[#1B5E20] overflow-hidden flex items-center px-6 sm:px-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/agri/hero_farm_canopy.jpg"
              alt="Farm crop canopy"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0D3311]/90 to-[#1B5E20]/75" />
            <div className="relative z-10 flex items-center gap-3.5 text-white">
              <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
                <AgriFeatureIcon type="shield" className="w-6 h-6 text-[#A5D6A7]" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#A5D6A7] block">
                  Account Recovery
                </span>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                  Forgot Your Password?
                </h1>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {!result ? (
              <>
                <p className="text-sm text-[#526652] leading-relaxed mb-6">
                  Enter the email address or phone number registered with your Ctrl_Agri account. We will generate a secure, single-use reset link valid for 15 minutes.
                </p>

                {serverError && (
                  <div
                    role="alert"
                    className="mb-5 p-4 rounded-2xl bg-[#FFEBEE] border border-[#EF9A9A] text-[#C62828] text-xs font-bold"
                  >
                    {serverError}
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div>
                    <label
                      htmlFor="recovery-contact"
                      className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                    >
                      Registered Email or Phone Number
                    </label>
                    <input
                      id="recovery-contact"
                      type="text"
                      autoComplete="username"
                      value={contactValue}
                      onChange={(e) => {
                        setContactValue(e.target.value);
                        if (fieldError) setFieldError(null);
                      }}
                      placeholder="e.g., +91 98765 43210 or farmer@example.com"
                      aria-invalid={Boolean(fieldError)}
                      className={`w-full px-4 py-3.5 rounded-2xl border text-sm font-semibold text-[#1A2E1A] placeholder-[#8A9E8A] bg-[#F9FBF9] focus:bg-white focus:outline-none transition-all duration-200 ${
                        fieldError
                          ? 'border-[#D32F2F] ring-2 ring-[#D32F2F]/15'
                          : 'border-[#D5E3D5] focus:border-[#1B5E20] focus:ring-4 focus:ring-[#1B5E20]/15'
                      }`}
                    />
                    {fieldError && (
                      <p className="mt-1.5 text-xs font-bold text-[#C62828]">{fieldError}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-4 px-6 bg-[#1B5E20] hover:bg-[#144718] text-white font-extrabold rounded-2xl text-sm shadow-md transition-all duration-200 active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                        <span>Generating Secure Reset Token...</span>
                      </>
                    ) : (
                      <span>Send Password Reset Link</span>
                    )}
                  </button>
                </form>
              </>
            ) : (
              <div className="space-y-5 animate-fadeIn">
                {/* Reset Token Created Card */}
                <div className="p-4 rounded-2xl bg-[#E8F5E9] border border-[#81C784] text-[#1B5E20]">
                  <div className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-xl bg-[#1B5E20] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                    </span>
                    <div>
                      <h2 className="text-sm font-black">Password Reset Request Processed</h2>
                      <p className="text-xs font-medium text-[#2E7D32] mt-1 leading-relaxed">
                        {result.message}
                      </p>
                      <p className="text-[11px] font-bold text-[#1B5E20] mt-2">
                        Token expiry: {result.expiresInMinutes} minutes • Single-use cryptographic token
                      </p>
                    </div>
                  </div>
                </div>

                {/* Transparent Provider Configuration Notice when RESEND_API_KEY / SMTP_HOST is not set */}
                {!result.deliveryConfigured && (
                  <div className="p-4 rounded-2xl bg-[#FFF8E1] border border-[#FFE082] text-[#795548] space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#E65100]">
                      <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>Email / SMS Delivery Provider Not Configured</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#5D4037]">
                      {result.deliveryNotice}
                    </p>
                    {result.missingConfiguration && result.missingConfiguration.length > 0 && (
                      <p className="text-[11px] font-mono bg-white/80 px-2.5 py-1.5 rounded-lg border border-[#FFE082] text-[#4E342E]">
                        Missing env vars: {result.missingConfiguration.join(', ')}
                      </p>
                    )}

                    {result.previewResetPath ? (
                      <div className="pt-2">
                        <p className="text-xs font-bold text-[#1B5E20] mb-2">
                          Developer Preview Mode: Your secure SHA-256 reset token is ready to verify:
                        </p>
                        <Link
                          href={result.previewResetPath}
                          className="w-full py-3.5 px-4 bg-[#1B5E20] hover:bg-[#144718] text-white font-extrabold rounded-xl text-xs shadow-sm transition-all flex items-center justify-center gap-2"
                        >
                          <span>Open Secure Reset Password Link</span>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                          </svg>
                        </Link>
                      </div>
                    ) : (
                      <p className="text-xs font-bold text-[#8D6E63]">
                        No registered account was found matching <span className="underline">{contactValue}</span>. Please check the spelling or create a new account.
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setResult(null);
                      setServerError(null);
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-[#D5E3D5] text-xs font-extrabold text-[#1A2E1A] hover:bg-[#F4F8F4]"
                  >
                    Try Another Email / Phone
                  </button>
                  <Link
                    href="/sign-in"
                    className="w-full sm:w-auto text-center px-5 py-2.5 rounded-xl bg-[#E8F5E9] text-[#1B5E20] text-xs font-extrabold hover:bg-[#C8E6C9]"
                  >
                    Return to Login
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
