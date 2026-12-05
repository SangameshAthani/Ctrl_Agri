'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CROP_CATALOG,
  type SupportedCrop,
  AREA_UNITS,
  SOIL_TYPES,
  IRRIGATION_METHODS,
} from '@/types/crop';
import {
  FarmerProfileSchema,
  FarmSchema,
  CropCycleSchema,
  PREFERRED_LANGUAGES,
  type FarmerProfile,
  type FarmRecord,
  type CropCycleRecord,
} from '@/lib/schemas/onboarding';
import {
  EMPTY_DEMO_STATE,
  createDemoId,
  loadDemoState,
  saveDemoState,
} from '@/lib/storage/demoStore';
import { notifyDemoStoreChanged } from '@/lib/storage/useDemoWorkspace';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import { AgriFeatureIcon, getCropPhotoUrl } from '@/components/ui/CropVisuals';

const KARNATAKA_DISTRICT_COORDS: { district: string; lat: number; lng: number }[] = [
  { district: 'Mandya', lat: 12.5218, lng: 76.8951 },
  { district: 'Mysuru', lat: 12.2958, lng: 76.6394 },
  { district: 'Kolar', lat: 13.1362, lng: 78.1291 },
  { district: 'Chikkaballapur', lat: 13.4355, lng: 77.7315 },
  { district: 'Hassan', lat: 13.0033, lng: 76.1004 },
  { district: 'Belagavi', lat: 15.8497, lng: 74.4977 },
  { district: 'Dharwad', lat: 15.4589, lng: 75.0078 },
  { district: 'Haveri', lat: 14.7951, lng: 75.3991 },
  { district: 'Raichur', lat: 16.212, lng: 77.3439 },
  { district: 'Shivamogga', lat: 13.9299, lng: 75.5681 },
  { district: 'Tumakuru', lat: 13.3379, lng: 77.1173 },
  { district: 'Davanagere', lat: 14.4644, lng: 75.9218 },
];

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

function checkRegistrationPassword(password: string) {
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
    minLength,
    hasLetterAndNumber: hasLetter && hasNumber,
    hasUpperOrSpecial,
    notCommon,
    isValid: minLength && hasLetter && hasNumber && notCommon,
  };
}

export function OnboardingWizard() {
  const router = useRouter();
  const { user, signInWithGoogle, syncWorkspaceNow } = useFirebase();
  const todayStr = new Date().toISOString().split('T')[0];

  const initialDraft = useMemo(() => {
    const loaded = loadDemoState();
    return loaded.ok ? loaded.data.onboardingDraft : null;
  }, []);

  const [step, setStep] = useState<1 | 2 | 3>(() => initialDraft?.step ?? 1);
  const [name, setName] = useState(
    () => initialDraft?.profile?.name || user?.displayName || ''
  );
  const [contactMethod, setContactMethod] = useState<'phone' | 'email'>(
    () =>
      initialDraft?.profile?.contactType ||
      (user?.email ? 'email' : 'phone')
  );
  const [contactValue, setContactValue] = useState(
    () => initialDraft?.profile?.contactValue || user?.email || ''
  );
  const [preferredLanguage, setPreferredLanguage] = useState(
    () => initialDraft?.profile?.preferredLanguage || 'en'
  );

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [accountRegisteredOnServer, setAccountRegisteredOnServer] = useState(false);

  const [village, setVillage] = useState(() => initialDraft?.profile?.village || '');
  const [district, setDistrict] = useState(
    () => initialDraft?.profile?.district || 'Mandya'
  );
  const [state] = useState(
    () => initialDraft?.profile?.state || 'Karnataka'
  );
  const [lat, setLat] = useState(() =>
    initialDraft?.profile?.coordinates?.latitude
      ? String(initialDraft.profile.coordinates.latitude)
      : '12.5218'
  );
  const [lng, setLng] = useState(() =>
    initialDraft?.profile?.coordinates?.longitude
      ? String(initialDraft.profile.coordinates.longitude)
      : '76.8951'
  );

  const [farmName, setFarmName] = useState(
    () => initialDraft?.farm?.name || 'Main Field Plot'
  );
  const [areaAcres, setAreaAcres] = useState(
    () => initialDraft?.farm?.area || '2.5'
  );
  const [areaUnit, setAreaUnit] = useState<(typeof AREA_UNITS)[number]>(
    () => initialDraft?.farm?.areaUnit || 'acres'
  );

  const [cropId, setCropId] = useState<SupportedCrop>(
    () => initialDraft?.cycle?.crop || CROP_CATALOG[0].id
  );
  const [sowingDate, setSowingDate] = useState(
    () => initialDraft?.cycle?.sowingDate || todayStr
  );
  const [soilType] = useState<(typeof SOIL_TYPES)[number]>('loamy');
  const [irrigationMethod] = useState<(typeof IRRIGATION_METHODS)[number]>('drip');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [isRegisteringStep1, setIsRegisteringStep1] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);

  const passwordStrength = useMemo(() => checkRegistrationPassword(password), [password]);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  // Persist onboarding draft inside demoStore on change
  useEffect(() => {
    const current = loadDemoState();
    if (!current.ok) return;
    saveDemoState({
      ...current.data,
      onboardingDraft: {
        step,
        profile: {
          name,
          contactType: contactMethod,
          contactValue,
          village,
          district,
          state,
          preferredLanguage,
          coordinates:
            lat && lng
              ? {
                  latitude: Number(lat),
                  longitude: Number(lng),
                  capturedAt: new Date().toISOString(),
                }
              : undefined,
        },
        farm: {
          name: farmName,
          area: areaAcres,
          areaUnit,
        },
        cycle: {
          crop: cropId,
          sowingDate,
          soilType,
          irrigationMethod,
        },
        savedAt: new Date().toISOString(),
      },
    });
  }, [
    step,
    name,
    contactMethod,
    contactValue,
    preferredLanguage,
    village,
    district,
    state,
    lat,
    lng,
    farmName,
    areaAcres,
    areaUnit,
    cropId,
    sowingDate,
    soilType,
    irrigationMethod,
  ]);

  const handleQuickFillGoogle = async () => {
    const signedIn = await signInWithGoogle();
    if (signedIn) {
      if (!name && signedIn.displayName) setName(signedIn.displayName);
      if (!contactValue && signedIn.email) {
        setContactMethod('email');
        setContactValue(signedIn.email);
      }
    }
  };

  const handleUseDeviceGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Geolocation is not supported by your browser.');
      return;
    }
    setGpsStatus('Detecting farm coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(4));
        setLng(pos.coords.longitude.toFixed(4));
        setGpsStatus('GPS coordinates captured.');
      },
      () => {
        setGpsStatus('Could not read GPS automatically. Using district coordinates.');
      },
      { timeout: 6000 }
    );
  };

  const handleNextFromStep1 = async () => {
    const parsed = FarmerProfileSchema.safeParse({
      name,
      contactType: contactMethod,
      contactValue,
      village: village.trim() || 'Mandya Rural',
      district,
      state,
      preferredLanguage,
    });

    const nextErrors: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
    }

    if (!accountRegisteredOnServer) {
      if (!password) {
        nextErrors.password = 'Please create a password for your account.';
      } else if (!passwordStrength.isValid) {
        nextErrors.password =
          'Password must be at least 8 characters and include both letters and numbers.';
      }

      if (!confirmPassword || password !== confirmPassword) {
        nextErrors.confirmPassword = 'Passwords do not match.';
      }
    }

    if (!acceptedTerms) {
      nextErrors.terms = 'Please accept the Ctrl_Agri terms and farm data privacy notice.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});

    if (!accountRegisteredOnServer) {
      setIsRegisteringStep1(true);
      try {
        const apiRes = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: user?.uid,
            name: name.trim(),
            contactMethod,
            contactValue: contactValue.trim(),
            password,
            confirmPassword,
            village: village.trim() || 'Mandya Rural',
            district: district.trim(),
            state: state.trim(),
            preferredLanguage,
          }),
        });

        const data = await apiRes.json();
        if (!apiRes.ok) {
          setErrors({
            contactValue: data.error || 'Could not register account. Please check your details.',
          });
          setIsRegisteringStep1(false);
          return;
        }

        setAccountRegisteredOnServer(true);
      } catch {
        setErrors({
          form: 'Network error while creating your account. Please try again.',
        });
        setIsRegisteringStep1(false);
        return;
      } finally {
        setIsRegisteringStep1(false);
      }
    }

    setStep(2);
  };

  const handleNextFromStep2 = () => {
    if (!village.trim() || village.trim().length < 2) {
      setErrors({ village: 'Please enter your village or town name.' });
      return;
    }

    const parsed = FarmSchema.safeParse({
      id: 'preview-farm-id',
      name: farmName,
      area: Number(areaAcres),
      areaUnit,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'farm');
        nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setStep(3);
  };

  const handleCompleteOnboarding = async () => {
    const farmId = createDemoId('farm');
    const cycleId = createDemoId('cycle');

    const cycleCheck = CropCycleSchema.safeParse({
      id: cycleId,
      farmId,
      crop: cropId,
      sowingDate,
      soilType,
      irrigationMethod,
      district,
    });

    if (!cycleCheck.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of cycleCheck.error.issues) {
        const key = String(issue.path[0] || 'crop');
        nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsCompleting(true);

    const profile: FarmerProfile = {
      name: name.trim(),
      contactType: contactMethod,
      contactValue: contactValue.trim(),
      village: village.trim(),
      district: district.trim(),
      state: state.trim(),
      preferredLanguage,
      coordinates:
        lat && lng
          ? {
              latitude: Number(lat),
              longitude: Number(lng),
              capturedAt: new Date().toISOString(),
            }
          : undefined,
    };

    const farm: FarmRecord = {
      id: farmId,
      name: farmName.trim(),
      area: Number(areaAcres),
      areaUnit,
    };

    const cycle: CropCycleRecord = {
      id: cycleId,
      farmId,
      crop: cropId,
      sowingDate,
      soilType,
      irrigationMethod,
      district: district.trim(),
    };

    const localRes = loadDemoState();
    const current = localRes.ok ? localRes.data : EMPTY_DEMO_STATE;
    const nextState = {
      ...current,
      profile,
      farms: [farm],
      cropCycles: [cycle],
      onboardingDraft: null,
      onboardingCompleted: true,
      isDemoSample: false,
    };

    saveDemoState(nextState);
    notifyDemoStoreChanged();

    if (user) {
      await syncWorkspaceNow();
    }

    setIsCompleting(false);
    router.push('/dashboard');
  };

  return (
    <div className="max-w-3xl mx-auto">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <Link
          href="/sign-in"
          className="inline-flex items-center gap-2 text-xs font-extrabold text-[#1B5E20] bg-white hover:bg-[#E8F5E9] border border-[#D5E3D5] px-3.5 py-2 rounded-xl transition-all"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
          </svg>
          Already have an account? Sign In
        </Link>

        <div className="inline-flex items-center gap-2">
          <label htmlFor="wizard-lang" className="text-xs font-extrabold text-[#1A2E1A]">
            Language:
          </label>
          <select
            id="wizard-lang"
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value)}
            className="rounded-xl border border-[#D5E3D5] bg-white px-3 py-1.5 text-xs font-extrabold text-[#1B5E20]"
          >
            {PREFERRED_LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#D5E3D5] shadow-xl overflow-hidden">
        {/* Top Hero Progress Header */}
        <div className="relative bg-[#1B5E20] px-6 sm:px-8 py-6 text-white overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/agri/hero_farm_canopy.jpg"
            alt="Farm canopy"
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D3311]/95 via-[#1B5E20]/85 to-[#1B5E20]/75" />

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[#A5D6A7] bg-white/10 px-3 py-1 rounded-full border border-white/15 mb-2">
                Step {step} of 3 • Guided Setup
              </span>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                Create Your Ctrl_Agri Farm Account
              </h1>
              <p className="text-xs text-[#E8F5E9]/90 mt-0.5">
                Set up your farmer account, farm location, and active crop cycle in under a minute.
              </p>
            </div>

            {user ? (
              <div className="bg-white/15 backdrop-blur-md border border-white/25 px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#81C784]" />
                <span>Google Linked: {user.email || user.displayName}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleQuickFillGoogle}
                className="bg-white text-[#1A2E1A] hover:bg-[#F4F8F4] px-4 py-2.5 rounded-xl text-xs font-extrabold shadow-sm transition-all flex items-center gap-2"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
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
                Quick Fill with Google
              </button>
            )}
          </div>

          {/* 3-Step Visual Progress Bar */}
          <div className="relative z-10 grid grid-cols-3 gap-2.5 mt-5 pt-4 border-t border-white/15">
            {[
              { num: 1, label: 'Farmer Profile', sub: 'Account & Security' },
              { num: 2, label: 'Farm Plot', sub: 'Area & GPS Location' },
              { num: 3, label: 'First Crop', sub: 'Active Crop Cycle' },
            ].map((item) => {
              const active = step === item.num;
              const done = step > item.num;
              return (
                <div
                  key={item.num}
                  className={`rounded-2xl px-3.5 py-2.5 border transition-all ${
                    active
                      ? 'bg-white text-[#1B5E20] border-white shadow-sm'
                      : done
                      ? 'bg-[#2E7D32]/80 text-white border-[#81C784]/50'
                      : 'bg-white/10 text-white/75 border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#1B5E20] text-white'
                          : done
                          ? 'bg-white text-[#1B5E20]'
                          : 'bg-white/20 text-white'
                      }`}
                    >
                      {done ? '✓' : item.num}
                    </span>
                    <span className="text-xs font-extrabold truncate">{item.label}</span>
                  </div>
                  <p
                    className={`text-[10px] mt-0.5 truncate ${
                      active ? 'text-[#526652] font-semibold' : 'text-white/70'
                    }`}
                  >
                    {item.sub}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Body */}
        <div className="p-6 sm:p-8">
          {errors.form && (
            <div
              role="alert"
              className="mb-5 p-4 rounded-2xl bg-[#FFEBEE] border border-[#EF9A9A] text-[#C62828] text-xs font-bold"
            >
              {errors.form}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Farmer Full Name */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="farmer-name"
                    className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                  >
                    Farmer Full Name *
                  </label>
                  <input
                    id="farmer-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Ramesh Gowda"
                    className="w-full px-4 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20] focus:ring-4 focus:ring-[#1B5E20]/15"
                  />
                  {errors.name && (
                    <p className="text-xs font-bold text-[#C62828] mt-1.5">{errors.name}</p>
                  )}
                </div>

                {/* Contact Method Toggle */}
                <div>
                  <label className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5">
                    Sign-In Contact Method
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setContactMethod('phone')}
                      className={`py-3 px-4 rounded-2xl text-xs font-extrabold border transition-all ${
                        contactMethod === 'phone'
                          ? 'bg-[#1B5E20] text-white border-[#1B5E20] shadow-sm'
                          : 'bg-[#F9FBF9] text-[#1A2E1A] border-[#D5E3D5] hover:bg-[#E8F5E9]'
                      }`}
                    >
                      Mobile Phone
                    </button>
                    <button
                      type="button"
                      onClick={() => setContactMethod('email')}
                      className={`py-3 px-4 rounded-2xl text-xs font-extrabold border transition-all ${
                        contactMethod === 'email'
                          ? 'bg-[#1B5E20] text-white border-[#1B5E20] shadow-sm'
                          : 'bg-[#F9FBF9] text-[#1A2E1A] border-[#D5E3D5] hover:bg-[#E8F5E9]'
                      }`}
                    >
                      Email Address
                    </button>
                  </div>
                </div>

                {/* Phone or Email Input */}
                <div>
                  <label
                    htmlFor="contact-value"
                    className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                  >
                    {contactMethod === 'phone' ? 'Mobile Number (+91) *' : 'Email Address *'}
                  </label>
                  <input
                    id="contact-value"
                    type={contactMethod === 'email' ? 'email' : 'tel'}
                    autoComplete={contactMethod === 'email' ? 'email' : 'tel'}
                    value={contactValue}
                    onChange={(e) => setContactValue(e.target.value)}
                    placeholder={
                      contactMethod === 'phone' ? '+91 98765 43210' : 'farmer@example.com'
                    }
                    className="w-full px-4 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20] focus:ring-4 focus:ring-[#1B5E20]/15"
                  />
                  {errors.contactValue && (
                    <p className="text-xs font-bold text-[#C62828] mt-1.5">
                      {errors.contactValue}
                    </p>
                  )}
                </div>

                {/* Password Input */}
                <div>
                  <label
                    htmlFor="register-password"
                    className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                  >
                    Create Password *
                  </label>
                  <div className="relative">
                    <input
                      id="register-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="8+ chars with letters & numbers"
                      className="w-full pl-4 pr-16 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20] focus:ring-4 focus:ring-[#1B5E20]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-1.5 right-2 px-2.5 rounded-xl text-xs font-extrabold text-[#1B5E20] hover:bg-[#E8F5E9]"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-xs font-bold text-[#C62828] mt-1.5">{errors.password}</p>
                  )}
                </div>

                {/* Confirm Password Input */}
                <div>
                  <label
                    htmlFor="register-confirm-password"
                    className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                  >
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <input
                      id="register-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full pl-4 pr-16 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20] focus:ring-4 focus:ring-[#1B5E20]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute inset-y-1.5 right-2 px-2.5 rounded-xl text-xs font-extrabold text-[#1B5E20] hover:bg-[#E8F5E9]"
                    >
                      {showConfirmPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="text-xs font-bold text-[#C62828] mt-1.5">
                      {errors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              {/* Password Strength Meter */}
              <div className="p-4 rounded-2xl bg-[#F9FBF9] border border-[#D5E3D5] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#1A2E1A]">
                    Password Security Check
                  </span>
                  <span
                    className={`text-xs font-black px-2.5 py-0.5 rounded-md ${
                      passwordStrength.score >= 3
                        ? 'bg-[#E8F5E9] text-[#1B5E20]'
                        : passwordStrength.score === 2
                        ? 'bg-[#FFF8E1] text-[#E65100]'
                        : 'bg-[#FFEBEE] text-[#C62828]'
                    }`}
                  >
                    {password.length === 0 ? 'Required' : passwordStrength.label}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((lvl) => (
                    <div
                      key={lvl}
                      className={`h-1.5 rounded-full transition-all ${
                        passwordStrength.score >= lvl
                          ? passwordStrength.score >= 3
                            ? 'bg-[#2E7D32]'
                            : passwordStrength.score === 2
                            ? 'bg-[#F57C00]'
                            : 'bg-[#D32F2F]'
                          : 'bg-[#E2ECE2]'
                      }`}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-bold">
                  <span className={passwordStrength.minLength ? 'text-[#1B5E20]' : 'text-[#6E826E]'}>
                    {passwordStrength.minLength ? '✓' : '○'} 8+ characters
                  </span>
                  <span className={passwordStrength.hasLetterAndNumber ? 'text-[#1B5E20]' : 'text-[#6E826E]'}>
                    {passwordStrength.hasLetterAndNumber ? '✓' : '○'} Letters & numbers
                  </span>
                  <span className={passwordStrength.hasUpperOrSpecial ? 'text-[#1B5E20]' : 'text-[#6E826E]'}>
                    {passwordStrength.hasUpperOrSpecial ? '✓' : '○'} Upper / symbol
                  </span>
                  <span className={passwordsMatch ? 'text-[#1B5E20]' : 'text-[#6E826E]'}>
                    {passwordsMatch ? '✓' : '○'} Passwords match
                  </span>
                </div>
              </div>

              {/* Terms & Privacy Consent */}
              <div>
                <label className="inline-flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-[#B8CCB8] text-[#1B5E20] focus:ring-[#1B5E20]"
                  />
                  <span className="text-xs font-semibold text-[#3A4D3A] leading-relaxed">
                    I agree to save my farm profile, crop schedule, and scouting diagnostics securely in Ctrl_Agri.
                  </span>
                </label>
                {errors.terms && (
                  <p className="text-xs font-bold text-[#C62828] mt-1">{errors.terms}</p>
                )}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={isRegisteringStep1}
                  onClick={handleNextFromStep1}
                  className="w-full sm:w-auto px-7 py-4 bg-[#1B5E20] hover:bg-[#144718] text-white font-extrabold rounded-2xl text-sm shadow-md transition-all active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {isRegisteringStep1 ? (
                    <>
                      <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <>
                      <span>Next — Farm Location</span>
                      <span>→</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="farm-name"
                    className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                  >
                    Farm Plot Name *
                  </label>
                  <input
                    id="farm-name"
                    type="text"
                    value={farmName}
                    onChange={(e) => setFarmName(e.target.value)}
                    placeholder="e.g., North Canal Plot"
                    className="w-full px-4 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20]"
                  />
                  {errors.name && (
                    <p className="text-xs font-bold text-[#C62828] mt-1">{errors.name}</p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label
                      htmlFor="farm-area"
                      className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                    >
                      Land Area *
                    </label>
                    <input
                      id="farm-area"
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={areaAcres}
                      onChange={(e) => setAreaAcres(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="area-unit"
                      className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                    >
                      Unit
                    </label>
                    <select
                      id="area-unit"
                      value={areaUnit}
                      onChange={(e) =>
                        setAreaUnit(e.target.value as (typeof AREA_UNITS)[number])
                      }
                      className="w-full px-2.5 py-3.5 rounded-2xl border border-[#D5E3D5] text-xs font-bold text-[#1A2E1A] bg-[#F9FBF9]"
                    >
                      {AREA_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  {errors.area && (
                    <p className="col-span-3 text-xs font-bold text-[#C62828] mt-1">
                      {errors.area}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="village-input"
                    className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                  >
                    Village / Town *
                  </label>
                  <input
                    id="village-input"
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="e.g., Srirangapatna"
                    className="w-full px-4 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20]"
                  />
                  {errors.village && (
                    <p className="text-xs font-bold text-[#C62828] mt-1">{errors.village}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="district-select"
                    className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                  >
                    District *
                  </label>
                  <select
                    id="district-select"
                    value={district}
                    onChange={(e) => {
                      const found = KARNATAKA_DISTRICT_COORDS.find(
                        (d) => d.district === e.target.value
                      );
                      setDistrict(e.target.value);
                      if (found) {
                        setLat(String(found.lat));
                        setLng(String(found.lng));
                      }
                    }}
                    className="w-full px-4 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20]"
                  >
                    {KARNATAKA_DISTRICT_COORDS.map((d) => (
                      <option key={d.district} value={d.district}>
                        {d.district}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* GPS Coordinate Capture Box */}
              <div className="p-4 rounded-2xl bg-[#F4F8F4] border border-[#D5E3D5]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <AgriFeatureIcon type="location" className="w-4 h-4 text-[#1B5E20]" />
                    <span className="text-xs font-extrabold text-[#1B5E20]">
                      GPS Coordinates (Live Weather & Spray Advisory)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleUseDeviceGps}
                    className="text-xs bg-white hover:bg-[#E8F5E9] text-[#1B5E20] font-extrabold px-3.5 py-1.5 rounded-xl border border-[#C8E6C9] transition-colors"
                  >
                    Use My GPS Location
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#526652] mb-1">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={lat}
                      onChange={(e) => setLat(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#D5E3D5] text-xs font-semibold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#526652] mb-1">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={lng}
                      onChange={(e) => setLng(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#D5E3D5] text-xs font-semibold bg-white"
                    />
                  </div>
                </div>
                {gpsStatus && (
                  <p className="text-[11px] text-[#1B5E20] mt-2 font-bold">{gpsStatus}</p>
                )}
              </div>

              <div className="pt-2 flex justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-3.5 bg-[#F4F8F4] hover:bg-[#E8F5E9] text-[#1A2E1A] font-extrabold rounded-2xl text-xs border border-[#D5E3D5]"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={handleNextFromStep2}
                  className="px-7 py-3.5 bg-[#1B5E20] hover:bg-[#144718] text-white font-extrabold rounded-2xl text-sm shadow-md transition-all"
                >
                  Next — Choose Crop →
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-2.5">
                  Select Primary Crop *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                  {CROP_CATALOG.map((crop) => {
                    const selected = cropId === crop.id;
                    return (
                      <button
                        key={crop.id}
                        type="button"
                        onClick={() => setCropId(crop.id)}
                        className={`text-left p-3 rounded-2xl border transition-all flex items-center gap-3 ${
                          selected
                            ? 'bg-[#E8F5E9] border-[#1B5E20] ring-2 ring-[#1B5E20]/20'
                            : 'bg-[#F9FBF9] border-[#D5E3D5] hover:bg-white'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getCropPhotoUrl(crop.id)}
                          alt={crop.label}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#D5E3D5]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-extrabold text-sm text-[#1A2E1A] truncate">
                              {crop.label}
                            </span>
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white text-[#1B5E20] border border-[#C8E6C9] shrink-0">
                              {crop.typicalCycleDays}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-[#2E7D32] truncate">
                            {crop.category}
                          </div>
                          <div className="text-[11px] text-[#6E826E] truncate">
                            {crop.karnatakaRegions}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {errors.crop && (
                  <p className="text-xs font-bold text-[#C62828] mt-1">{errors.crop}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="sowing-date"
                  className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                >
                  Sowing / Transplanting Date *
                </label>
                <input
                  id="sowing-date"
                  type="date"
                  value={sowingDate}
                  onChange={(e) => setSowingDate(e.target.value)}
                  className="w-full px-4 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20]"
                />
                {errors.sowingDate && (
                  <p className="text-xs font-bold text-[#C62828] mt-1">{errors.sowingDate}</p>
                )}
              </div>

              <div className="pt-2 flex justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-3.5 bg-[#F4F8F4] hover:bg-[#E8F5E9] text-[#1A2E1A] font-extrabold rounded-2xl text-xs border border-[#D5E3D5]"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  disabled={isCompleting}
                  onClick={handleCompleteOnboarding}
                  className="px-7 py-4 bg-[#1B5E20] hover:bg-[#144718] text-white font-extrabold rounded-2xl text-sm shadow-md transition-all disabled:opacity-60"
                >
                  {isCompleting ? 'Launching Farm Workspace...' : 'Complete Farm Setup →'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
