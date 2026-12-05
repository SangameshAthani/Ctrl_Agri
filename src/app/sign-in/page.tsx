'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppShell } from '@/components/ui/AppShell';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import {
  loadWorkspaceFromFirestore,
  syncWorkspaceToFirestore,
} from '@/lib/firebase/client';
import {
  EMPTY_DEMO_STATE,
  loadDemoState,
  saveDemoState,
} from '@/lib/storage/demoStore';
import { notifyDemoStoreChanged } from '@/lib/storage/useDemoWorkspace';
import { AgriFeatureIcon } from '@/components/ui/CropVisuals';

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signInWithGoogle } = useFirebase();

  const [contactValue, setContactValue] = useState(() => {
    const res = loadDemoState();
    return res.ok && res.data.profile?.contactValue ? res.data.profile.contactValue : '';
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{ contact?: string; password?: string }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const resetSuccess = searchParams.get('reset') === 'success';

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setFieldErrors({});
    setIsGoogleLoading(true);
    setStatusMessage('Opening Google Sign-In...');

    try {
      const signedInUser = await signInWithGoogle();
      if (!signedInUser) {
        setErrorMessage('Google sign-in was cancelled or could not complete.');
        setStatusMessage(null);
        return;
      }

      setStatusMessage('Checking your farm workspace in cloud storage...');
      const cloudWorkspace = await loadWorkspaceFromFirestore(signedInUser);

      if (cloudWorkspace && cloudWorkspace.profile) {
        const localRes = loadDemoState();
        const current = localRes.ok ? localRes.data : EMPTY_DEMO_STATE;
        saveDemoState({
          ...current,
          profile: cloudWorkspace.profile,
          farms: cloudWorkspace.farms?.length ? cloudWorkspace.farms : current.farms,
          cropCycles: cloudWorkspace.cropCycles?.length
            ? cloudWorkspace.cropCycles
            : current.cropCycles,
          scoutingVisits: cloudWorkspace.scoutingVisits?.length
            ? cloudWorkspace.scoutingVisits
            : current.scoutingVisits,
          onboardingCompleted: true,
        });
        notifyDemoStoreChanged();
        setStatusMessage('Welcome back! Opening your farm dashboard...');
        router.push('/dashboard');
        return;
      }

      const localRes = loadDemoState();
      const localState = localRes.ok ? localRes.data : EMPTY_DEMO_STATE;
      if (localState.profile && localState.onboardingCompleted) {
        setStatusMessage('Linking your existing device profile to your Google account...');
        await syncWorkspaceToFirestore(signedInUser, localState);
        router.push('/dashboard');
        return;
      }

      setStatusMessage('Google account connected! Finishing your farm profile setup...');
      router.push('/create-account');
    } catch (err: unknown) {
      const firebaseError = err as { message?: string };
      setErrorMessage(
        firebaseError.message || 'Unable to sign in with Google right now. Please try again.'
      );
      setStatusMessage(null);
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const trimmedContact = contactValue.trim();
    const nextFieldErrors: { contact?: string; password?: string } = {};

    if (!trimmedContact) {
      nextFieldErrors.contact = 'Please enter your email or phone number.';
    }
    if (!password) {
      nextFieldErrors.password = 'Please enter your password.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactValue: trimmedContact,
          password,
          rememberMe,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || 'Incorrect email or password. Please try again.');
        setIsLoading(false);
        return;
      }

      const localRes = loadDemoState();
      const current = localRes.ok ? localRes.data : EMPTY_DEMO_STATE;
      if (data.user) {
        const updatedProfile = {
          name: data.user.name || current.profile?.name || 'Farmer',
          contactType: (data.user.contactMethod === 'email' ||
          String(data.user.contactValue || '').includes('@')
            ? 'email'
            : 'phone') as 'email' | 'phone',
          contactValue: data.user.contactValue || trimmedContact,
          village: data.user.village || current.profile?.village || 'Mandya Rural',
          district: data.user.district || current.profile?.district || 'Mandya',
          state: data.user.state || current.profile?.state || 'Karnataka',
          preferredLanguage:
            data.user.preferredLanguage || current.profile?.preferredLanguage || 'en',
          coordinates: current.profile?.coordinates,
        };
        saveDemoState({
          ...current,
          profile: updatedProfile,
          onboardingCompleted: true,
        });
        notifyDemoStoreChanged();
      }

      setStatusMessage('Signed in! Redirecting to your farm dashboard...');
      router.push('/dashboard');
    } catch {
      setErrorMessage(
        'Unable to connect to the server. Please check your connection and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-2 sm:py-6 px-1 sm:px-2">
      {/* Top Bar: Back to Overview & Language Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-extrabold text-[#1B5E20] bg-white hover:bg-[#E8F5E9] border border-[#D5E3D5] px-3.5 py-2 rounded-xl transition-all duration-200 active:scale-[0.98]"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Overview
        </Link>
        <LanguageSelector compact />
      </div>

      {/* Responsive Two-Section Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white border border-[#D5E3D5] shadow-xl">
        {/* LEFT SECTION: Agricultural Showcase & Brand Story */}
        <div className="lg:col-span-5 relative min-h-[240px] sm:min-h-[300px] lg:min-h-[620px] flex flex-col justify-between p-6 sm:p-8 text-white overflow-hidden bg-[#1B5E20]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/agri/hero_farm_canopy.jpg"
            alt="Sunlit green agricultural field canopy"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D3311]/95 via-[#1B5E20]/75 to-[#0D3311]/60" />

          {/* Brand Header */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2.5 bg-white/15 backdrop-blur-md border border-white/25 px-3.5 py-2 rounded-2xl">
              <span className="w-8 h-8 rounded-xl bg-[#4CAF50] text-white flex items-center justify-center shadow-sm">
                <AgriFeatureIcon type="crop" className="w-5 h-5" />
              </span>
              <div>
                <span className="text-sm font-black tracking-tight block leading-none">
                  Ctrl_Agri
                </span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#C8E6C9]">
                  Smart Farm Companion
                </span>
              </div>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-extrabold bg-black/30 backdrop-blur-sm px-3 py-1 rounded-full border border-white/15 text-[#E8F5E9]">
              <span className="w-2 h-2 rounded-full bg-[#81C784] animate-pulse" />
              Pl@ntNet + Cloud Sync
            </span>
          </div>

          {/* Core Headline & Value Pillars */}
          <div className="relative z-10 my-auto py-6">
            <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-[#A5D6A7] mb-2">
              Agricultural Intelligence
            </span>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-tight mb-3">
              Smarter Farming Starts Here
            </h1>
            <p className="text-sm sm:text-base text-[#E8F5E9]/90 font-medium leading-relaxed max-w-md">
              Your farm, crops and insights in one place.
            </p>

            {/* Visual Capability Badges */}
            <div className="hidden sm:grid grid-cols-3 gap-2.5 mt-6 pt-6 border-t border-white/15">
              <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-3 border border-white/15">
                <AgriFeatureIcon type="camera" className="w-5 h-5 text-[#A5D6A7] mb-1.5" />
                <p className="text-xs font-extrabold">Plant Scanner</p>
                <p className="text-[10px] text-white/75">Instant species & health check</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-3 border border-white/15">
                <AgriFeatureIcon type="crop" className="w-5 h-5 text-[#A5D6A7] mb-1.5" />
                <p className="text-xs font-extrabold">Crop Cycles</p>
                <p className="text-[10px] text-white/75">Stage & task tracking</p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-3 border border-white/15">
                <AgriFeatureIcon type="weather" className="w-5 h-5 text-[#A5D6A7] mb-1.5" />
                <p className="text-xs font-extrabold">Spray Advisories</p>
                <p className="text-[10px] text-white/75">Live local weather alerts</p>
              </div>
            </div>
          </div>

          {/* Bottom Trust Note */}
          <div className="relative z-10 hidden lg:flex items-center justify-between text-xs text-[#C8E6C9]/90 pt-3 border-t border-white/15">
            <span>Designed for farmers & field agronomists</span>
            <span className="font-bold">English • ಕನ್ನಡ • हिन्दी • తెలుగు • தமிழ்</span>
          </div>
        </div>

        {/* RIGHT SECTION: Clean Login Form Card */}
        <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center bg-white">
          <div className="max-w-md mx-auto w-full">
            <div className="mb-6">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#1B5E20] bg-[#E8F5E9] px-3 py-1 rounded-lg border border-[#C8E6C9] mb-2.5">
                Farmer Account Login
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-[#1A2E1A] tracking-tight">
                Welcome back to your farm
              </h2>
              <p className="text-sm text-[#526652] mt-1">
                Sign in with your registered phone number, email address, or Google account.
              </p>
            </div>

            {/* Password Reset Success Banner */}
            {resetSuccess && (
              <div
                role="status"
                className="mb-5 p-4 rounded-2xl bg-[#E8F5E9] border border-[#81C784] text-[#1B5E20] text-xs font-bold flex items-start gap-3 animate-fadeIn"
              >
                <svg className="w-5 h-5 text-[#2E7D32] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                <div>
                  <p className="font-extrabold text-sm">Password updated</p>
                  <p className="text-[#2E7D32] mt-0.5">
                    Your password has been reset. Please sign in with your new password below.
                  </p>
                </div>
              </div>
            )}

            {/* Status Banner */}
            {statusMessage && (
              <div
                role="status"
                className="mb-5 p-3.5 rounded-2xl bg-[#E8F5E9] border border-[#A5D6A7] text-[#1B5E20] text-xs font-bold flex items-center gap-2.5"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-[#2E7D32] animate-ping shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Error Banner */}
            {errorMessage && (
              <div
                role="alert"
                className="mb-5 p-4 rounded-2xl bg-[#FFEBEE] border border-[#EF9A9A] text-[#C62828] text-xs font-bold flex items-start gap-2.5"
              >
                <svg className="w-5 h-5 text-[#C62828] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
                </svg>
                <div className="flex-1">
                  <p className="font-extrabold">{errorMessage}</p>
                </div>
              </div>
            )}

            {/* Primary Login Form */}
            <form onSubmit={handlePasswordSignIn} noValidate className="space-y-4">
              {/* Email or Phone Input */}
              <div>
                <label
                  htmlFor="login-contact"
                  className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                >
                  Email or Phone Number
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#526652] pointer-events-none">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                  </span>
                  <input
                    id="login-contact"
                    type="text"
                    autoComplete="username"
                    value={contactValue}
                    onChange={(e) => {
                      setContactValue(e.target.value);
                      if (fieldErrors.contact) {
                        setFieldErrors((prev) => ({ ...prev, contact: undefined }));
                      }
                    }}
                    placeholder="e.g., +91 98765 43210 or farmer@example.com"
                    aria-invalid={Boolean(fieldErrors.contact)}
                    aria-describedby={fieldErrors.contact ? 'login-contact-error' : undefined}
                    className={`w-full pl-11 pr-4 py-3.5 rounded-2xl border text-sm font-semibold text-[#1A2E1A] placeholder-[#8A9E8A] bg-[#F9FBF9] focus:bg-white focus:outline-none transition-all duration-200 ${
                      fieldErrors.contact
                        ? 'border-[#D32F2F] ring-2 ring-[#D32F2F]/15'
                        : 'border-[#D5E3D5] focus:border-[#1B5E20] focus:ring-4 focus:ring-[#1B5E20]/15'
                    }`}
                  />
                </div>
                {fieldErrors.contact && (
                  <p id="login-contact-error" className="mt-1.5 text-xs font-bold text-[#C62828]">
                    {fieldErrors.contact}
                  </p>
                )}
              </div>

              {/* Password Input with Show/Hide Toggle */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider"
                  >
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-extrabold text-[#1B5E20] hover:text-[#2E7D32] hover:underline focus:outline-none focus:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#526652] pointer-events-none">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                  </span>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    placeholder="Enter your password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                    className={`w-full pl-11 pr-20 py-3.5 rounded-2xl border text-sm font-semibold text-[#1A2E1A] placeholder-[#8A9E8A] bg-[#F9FBF9] focus:bg-white focus:outline-none transition-all duration-200 ${
                      fieldErrors.password
                        ? 'border-[#D32F2F] ring-2 ring-[#D32F2F]/15'
                        : 'border-[#D5E3D5] focus:border-[#1B5E20] focus:ring-4 focus:ring-[#1B5E20]/15'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-1.5 right-2 px-3 rounded-xl text-xs font-extrabold text-[#1B5E20] hover:bg-[#E8F5E9] transition-colors"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="login-password-error" className="mt-1.5 text-xs font-bold text-[#C62828]">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {/* Remember Me Checkbox */}
              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[#B8CCB8] text-[#1B5E20] focus:ring-[#1B5E20]"
                  />
                  <span className="text-xs font-bold text-[#3A4D3A]">
                    Remember me on this device
                  </span>
                </label>
              </div>

              {/* Primary Login Button */}
              <button
                type="submit"
                disabled={isLoading || isGoogleLoading}
                className="w-full py-4 px-6 bg-[#1B5E20] hover:bg-[#144718] text-white font-extrabold rounded-2xl text-sm shadow-md hover:shadow-lg transition-all duration-200 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2.5"
              >
                {isLoading ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Farm Dashboard</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="relative flex py-5 items-center">
              <div className="flex-grow border-t border-[#E2ECE2]" />
              <span className="flex-shrink mx-3 text-[11px] font-extrabold uppercase tracking-wider text-[#6E826E]">
                Or continue with
              </span>
              <div className="flex-grow border-t border-[#E2ECE2]" />
            </div>

            {/* Google Sign-In Button */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isGoogleLoading || isLoading}
              className="w-full py-3.5 px-5 bg-white hover:bg-[#F4F8F4] text-[#1A2E1A] font-extrabold rounded-2xl text-sm border-2 border-[#D5E3D5] shadow-sm transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-3 disabled:opacity-60"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>{isGoogleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>

            {/* Registration Link */}
            <div className="mt-6 pt-5 border-t border-[#E2ECE2] text-center">
              <p className="text-xs font-semibold text-[#526652]">
                New to Ctrl_Agri?{' '}
                <Link
                  href="/create-account"
                  className="text-[#1B5E20] font-extrabold hover:underline ml-1"
                >
                  Create your Farmer Account →
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="max-w-md mx-auto py-16 text-center text-sm font-bold text-[#526652]">
            Loading login...
          </div>
        }
      >
        <SignInContent />
      </Suspense>
    </AppShell>
  );
}
