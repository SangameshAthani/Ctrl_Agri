'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { normalizeCropIdentifier } from '@/lib/agronomy-dataset';
import {
  CropCycleSchema,
  FarmerProfileSchema,
  FarmSchema,
  PREFERRED_LANGUAGES,
  type AuthContactType,
  type FarmerProfile,
} from '@/lib/schemas/onboarding';
import {
  clearDemoState,
  createDemoId,
  saveDemoState,
  type DemoWorkspaceState,
  type OnboardingDraft,
} from '@/lib/storage/demoStore';
import { loadPendingPublicScan } from '@/lib/storage/publicScanSession';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';
import {
  AREA_UNITS,
  CROP_CATALOG,
  IRRIGATION_METHODS,
  SOIL_TYPES,
  type AreaUnit,
  type IrrigationMethod,
  type SoilType,
  type SupportedCrop,
} from '@/types/crop';

const STEPS = [
  { number: 1, title: 'Farmer Profile', shortTitle: 'Profile' },
  { number: 2, title: 'Add Farm', shortTitle: 'Farm' },
  { number: 3, title: 'Crop Cycle', shortTitle: 'Crop' },
] as const;

const UNIT_OPTIONS = AREA_UNITS.map((u) => ({
  value: u,
  label: u.charAt(0).toUpperCase() + u.slice(1),
}));

const SOIL_OPTIONS = [
  { value: '', label: 'Select soil type (if known)' },
  ...SOIL_TYPES.map((s) => ({
    value: s,
    label: s
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' / '),
  })),
];

const IRRIGATION_OPTIONS = [
  { value: '', label: 'Select irrigation method (if known)' },
  ...IRRIGATION_METHODS.map((m) => ({
    value: m,
    label: m.charAt(0).toUpperCase() + m.slice(1),
  })),
];

type FieldErrors = Record<string, string>;

function extractZodErrors(
  issues: readonly { path: PropertyKey[]; message: string }[],
): FieldErrors {
  const map: FieldErrors = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!map[key]) {
      map[key] = issue.message;
    }
  }
  return map;
}

function OnboardingWizardInner({
  initialState,
  onComplete,
}: {
  initialState: DemoWorkspaceState;
  onComplete: () => void;
}) {
  const { user: firebaseUser, syncWorkspaceNow } = useFirebase();
  const draft = initialState.onboardingDraft;
  const savedProfile = initialState.profile;

  const [step, setStep] = useState<1 | 2 | 3>(draft?.step ?? 1);
  const [resumedAt, setResumedAt] = useState<string | null>(
    draft?.savedAt ?? null,
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [draftSavedNotice, setDraftSavedNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  // Step 1: Profile
  const [name, setName] = useState(
    draft?.profile?.name ??
      savedProfile?.name ??
      firebaseUser?.displayName ??
      '',
  );
  const [contactType, setContactType] = useState<AuthContactType>(
    draft?.profile?.contactType ??
      savedProfile?.contactType ??
      (firebaseUser?.email ? 'email' : 'phone'),
  );
  const [contactValue, setContactValue] = useState(
    draft?.profile?.contactValue ??
      savedProfile?.contactValue ??
      firebaseUser?.email ??
      firebaseUser?.phoneNumber ??
      '',
  );
  const [village, setVillage] = useState(
    draft?.profile?.village ?? savedProfile?.village ?? '',
  );
  const [district, setDistrict] = useState(
    draft?.profile?.district ?? savedProfile?.district ?? '',
  );
  const [stateName, setStateName] = useState(
    draft?.profile?.state ?? savedProfile?.state ?? '',
  );
  const [preferredLanguage, setPreferredLanguage] = useState(
    draft?.profile?.preferredLanguage ??
      savedProfile?.preferredLanguage ??
      'en',
  );
  const [coordinates, setCoordinates] = useState<FarmerProfile['coordinates']>(
    draft?.profile?.coordinates ?? savedProfile?.coordinates,
  );
  const [locationStatus, setLocationStatus] = useState<string | null>(null);

  // Step 2: Farm
  const [farmName, setFarmName] = useState(draft?.farm?.name ?? '');
  const [farmArea, setFarmArea] = useState(draft?.farm?.area ?? '');
  const [farmAreaUnit, setFarmAreaUnit] = useState<AreaUnit>(
    draft?.farm?.areaUnit ?? 'acres',
  );

  // Step 3: Crop Cycle
  const [crop, setCrop] = useState<SupportedCrop>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = normalizeCropIdentifier(params.get('crop'));
      if (fromUrl) return fromUrl;
    }
    return draft?.cycle?.crop ?? 'tomato';
  });
  const [variety, setVariety] = useState(draft?.cycle?.variety ?? '');
  const [sowingDate, setSowingDate] = useState(draft?.cycle?.sowingDate ?? '');
  const [soilType, setSoilType] = useState(draft?.cycle?.soilType ?? '');
  const [irrigationMethod, setIrrigationMethod] = useState(
    draft?.cycle?.irrigationMethod ?? '',
  );

  function buildDraft(targetStep: 1 | 2 | 3): OnboardingDraft {
    return {
      step: targetStep,
      profile: {
        name,
        contactType,
        contactValue,
        village,
        district,
        state: stateName,
        preferredLanguage,
        coordinates,
      },
      farm: {
        name: farmName,
        area: farmArea,
        areaUnit: farmAreaUnit,
      },
      cycle: {
        crop,
        variety,
        sowingDate,
        soilType,
        irrigationMethod,
      },
      savedAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }

  function persistDraft(targetStep: 1 | 2 | 3, showBanner = false) {
    setSaveError(null);
    const nextState: DemoWorkspaceState = {
      ...initialState,
      onboardingDraft: buildDraft(targetStep),
    };
    const res = saveDemoState(nextState);
    if (!res.ok) {
      setSaveError(res.error);
      return false;
    }
    notifyDemoStoreChanged();
    if (showBanner) {
      setDraftSavedNotice(
        'Progress saved. You can safely close and resume anytime.',
      );
    }
    return true;
  }

  function handleRequestLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationStatus(
        'GPS location is not supported by this browser. Please enter village, district, and state manually.',
      );
      return;
    }
    setLocationStatus('Detecting GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoordinates({
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
          capturedAt: new Date().toISOString(),
        });
        setLocationStatus(
          `GPS coordinates captured (${pos.coords.latitude.toFixed(3)}°N, ${pos.coords.longitude.toFixed(3)}°E).`,
        );
      },
      () => {
        setLocationStatus(
          'Location permission was not granted. You can continue using manual village, district, and state entry.',
        );
      },
      { timeout: 8000 },
    );
  }

  function handleStep1Next() {
    setDraftSavedNotice(null);
    const parsed = FarmerProfileSchema.safeParse({
      name,
      contactType,
      contactValue,
      village,
      district,
      state: stateName,
      preferredLanguage,
      coordinates,
    });
    if (!parsed.success) {
      setErrors(extractZodErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    if (persistDraft(2)) {
      setStep(2);
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleStep2Next() {
    setDraftSavedNotice(null);
    const numericArea = Number(farmArea);
    const parsed = FarmSchema.safeParse({
      id: 'draft-farm',
      name: farmName,
      area: Number.isFinite(numericArea) ? numericArea : -1,
      areaUnit: farmAreaUnit,
    });
    if (!parsed.success) {
      setErrors(extractZodErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    if (persistDraft(3)) {
      setStep(3);
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleCompleteOnboarding() {
    setDraftSavedNotice(null);
    setSaveError(null);

    const profileCheck = FarmerProfileSchema.safeParse({
      name,
      contactType,
      contactValue,
      village,
      district,
      state: stateName,
      preferredLanguage,
      coordinates,
    });
    if (!profileCheck.success) {
      setStep(1);
      setErrors(extractZodErrors(profileCheck.error.issues));
      return;
    }

    const farmId = createDemoId('farm');
    const farmCheck = FarmSchema.safeParse({
      id: farmId,
      name: farmName,
      area: Number(farmArea),
      areaUnit: farmAreaUnit,
    });
    if (!farmCheck.success) {
      setStep(2);
      setErrors(extractZodErrors(farmCheck.error.issues));
      return;
    }

    const cycleId = createDemoId('cycle');
    const cycleCheck = CropCycleSchema.safeParse({
      id: cycleId,
      farmId,
      crop,
      variety: variety.trim() || undefined,
      sowingDate,
      soilType: soilType ? (soilType as SoilType) : undefined,
      irrigationMethod: irrigationMethod
        ? (irrigationMethod as IrrigationMethod)
        : undefined,
    });
    if (!cycleCheck.success) {
      setErrors(extractZodErrors(cycleCheck.error.issues));
      return;
    }

    setErrors({});
    const nextState: DemoWorkspaceState = {
      ...initialState,
      profile: profileCheck.data,
      farms: [...initialState.farms, farmCheck.data],
      cropCycles: [...initialState.cropCycles, cycleCheck.data],
      onboardingDraft: null,
      onboardingCompleted: true,
      isDemoSample: false,
    };

    const res = saveDemoState(nextState);
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }

    notifyDemoStoreChanged();
    if (firebaseUser) {
      void syncWorkspaceNow();
    }
    onComplete();
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleStartFresh() {
    const res = clearDemoState();
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    notifyDemoStoreChanged();
    setStep(1);
    setResumedAt(null);
    setErrors({});
    setName(firebaseUser?.displayName ?? '');
    setContactType(firebaseUser?.email ? 'email' : 'phone');
    setContactValue(firebaseUser?.email ?? firebaseUser?.phoneNumber ?? '');
    setVillage('');
    setDistrict('');
    setStateName('');
    setPreferredLanguage('en');
    setCoordinates(undefined);
    setLocationStatus(null);
    setFarmName('');
    setFarmArea('');
    setFarmAreaUnit('acres');
    setCrop('tomato');
    setVariety('');
    setSowingDate('');
    setSoilType('');
    setIrrigationMethod('');
  }

  return (
    <div className="space-y-5">
      {resumedAt && (
        <Alert tone="success" title={`Resumed saved setup (${resumedAt})`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>You can continue where you left off or start over.</span>
            <Button variant="outline" onClick={handleStartFresh}>
              Reset Form
            </Button>
          </div>
        </Alert>
      )}

      {draftSavedNotice && (
        <Alert tone="success" title="Progress Saved">
          {draftSavedNotice}
        </Alert>
      )}

      {saveError && (
        <ErrorState
          title="Save Error"
          description={saveError}
          onRetry={() => persistDraft(step, true)}
        />
      )}

      {/* Progress Indicator */}
      <nav
        aria-label="Onboarding progress"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
      >
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-ink-muted)] sm:text-sm">
          <span>
            Step {step} of {STEPS.length}: {STEPS[step - 1].title}
          </span>
          <span>{Math.round((step / STEPS.length) * 100)}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-label="Onboarding step progress"
          className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-subtle)]"
        >
          <div
            className="h-full rounded-full bg-[var(--color-forest-700)] transition-[width] duration-200"
            style={{ width: `${(step / STEPS.length) * 100}%` }}
          />
        </div>
        <ol className="mt-3 grid grid-cols-3 gap-2">
          {STEPS.map((s) => {
            const isCurrent = s.number === step;
            const isDone = s.number < step;
            return (
              <li key={s.number}>
                <button
                  type="button"
                  disabled={!isDone}
                  onClick={() => {
                    if (isDone) {
                      setErrors({});
                      setStep(s.number);
                    }
                  }}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border px-2 py-1.5 text-xs font-semibold sm:text-sm ${
                    isCurrent
                      ? 'border-[var(--color-forest-700)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]'
                      : isDone
                        ? 'border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-ink-subtle)]'
                  }`}
                >
                  <span>{s.number}.</span>
                  <span>{s.shortTitle}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step 1: Farmer Profile */}
      {step === 1 && (
        <Card>
          <CardHeader
            title="Step 1: Farmer Profile"
            description="Enter your contact and location details to personalize crop schedules and hyper-local weather advisories."
          />
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleStep1Next();
            }}
            noValidate
          >
            <Input
              label="Full Name *"
              name="name"
              autoComplete="name"
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Contact Method *"
                value={contactType}
                onChange={(e) => {
                  setContactType(e.target.value as AuthContactType);
                  setErrors((prev) => ({ ...prev, contactValue: '' }));
                }}
                options={[
                  { value: 'phone', label: 'Phone Number' },
                  { value: 'email', label: 'Email Address' },
                ]}
              />
              <Input
                label={contactType === 'phone' ? 'Phone Number *' : 'Email Address *'}
                name="contactValue"
                type={contactType === 'phone' ? 'tel' : 'email'}
                inputMode={contactType === 'phone' ? 'tel' : 'email'}
                autoComplete={contactType === 'phone' ? 'tel' : 'email'}
                placeholder={
                  contactType === 'phone'
                    ? 'Enter 10-digit mobile number'
                    : 'Enter your email address'
                }
                value={contactValue}
                onChange={(e) => setContactValue(e.target.value)}
                error={errors.contactValue}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Village / Town *"
                name="village"
                placeholder="Enter village or town"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                error={errors.village}
              />
              <Input
                label="District *"
                name="district"
                placeholder="e.g., Bengaluru Rural, Mandya, Dharwad"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                error={errors.district}
              />
              <Input
                label="State *"
                name="state"
                placeholder="e.g., Karnataka"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                error={errors.state}
              />
            </div>

            <Select
              label="Preferred Language *"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              options={PREFERRED_LANGUAGES}
              error={errors.preferredLanguage}
            />

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
              <p className="text-sm font-semibold text-[var(--color-ink)]">
                GPS Field Location (Recommended for Microclimate Weather)
              </p>
              <p className="mt-1 text-xs leading-5 text-[var(--color-ink-muted)]">
                Share your field’s GPS coordinates for exact Open-Meteo
                temperature, humidity, wind speed, and leaf wetness risk at your
                plot.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRequestLocation}
                >
                  Use GPS Location
                </Button>
                {coordinates && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setCoordinates(undefined);
                      setLocationStatus('GPS coordinates cleared.');
                    }}
                  >
                    Clear Coordinates
                  </Button>
                )}
              </div>
              {locationStatus && (
                <p
                  role="status"
                  className="mt-2 text-xs font-medium text-[var(--color-ink-muted)]"
                >
                  {locationStatus}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => persistDraft(1, true)}
              >
                Save &amp; Resume Later
              </Button>
              <Button type="submit" variant="primary" size="lg">
                Continue to Add Farm
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Step 2: Add Farm */}
      {step === 2 && (
        <Card>
          <CardHeader
            title="Step 2: Add Your Farm"
            description="Enter a recognizable farm name and its land area."
          />
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleStep2Next();
            }}
            noValidate
          >
            <Input
              label="Farm Name or Plot Label *"
              name="farmName"
              placeholder="e.g., Main Field or Canal Plot"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              error={errors.name}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Land Area *"
                name="farmArea"
                type="text"
                inputMode="decimal"
                placeholder="e.g., 2.5"
                value={farmArea}
                onChange={(e) => setFarmArea(e.target.value)}
                error={errors.area}
                hint="Enter a positive number (decimals allowed)."
              />
              <Select
                label="Area Unit *"
                value={farmAreaUnit}
                onChange={(e) => setFarmAreaUnit(e.target.value as AreaUnit)}
                options={UNIT_OPTIONS}
                error={errors.areaUnit}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setErrors({});
                    setStep(1);
                  }}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => persistDraft(2, true)}
                >
                  Save Draft
                </Button>
              </div>
              <Button type="submit" variant="primary" size="lg">
                Continue to Crop Cycle
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Step 3: Add Crop Cycle */}
      {step === 3 && (
        <Card>
          <CardHeader
            title="Step 3: Add First Crop Cycle"
            description="Choose tomato, rice, or cotton and enter sowing or transplanting details."
          />
          <form
            className="mt-5 space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              handleCompleteOnboarding();
            }}
            noValidate
          >
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-[var(--color-ink)]">
                Select Crop *
              </legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {CROP_CATALOG.map((item) => {
                  const selected = crop === item.id;
                  return (
                    <label
                      key={item.id}
                      className={`flex min-h-14 cursor-pointer flex-col justify-center rounded-[var(--radius-md)] border p-3.5 transition-colors ${
                        selected
                          ? 'border-[var(--color-forest-700)] bg-[var(--color-leaf-50)]'
                          : 'border-[var(--color-border-strong)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="crop"
                          value={item.id}
                          checked={selected}
                          onChange={() => setCrop(item.id)}
                          className="h-4 w-4 accent-[var(--color-forest-900)]"
                        />
                        <span className="text-base font-semibold text-[var(--color-ink)]">
                          {item.label}
                        </span>
                      </span>
                      <span className="mt-1 pl-6 text-xs text-[var(--color-ink-muted)]">
                        {item.typicalCycleDays}
                      </span>
                    </label>
                  );
                })}
              </div>
              {errors.crop && (
                <p
                  role="alert"
                  className="text-xs font-medium text-[var(--color-error-ink)]"
                >
                  {errors.crop}
                </p>
              )}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Variety (if known)"
                name="variety"
                placeholder="e.g., Arka Rakshak, Swarna, Hybrid"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                hint="Optional — leave blank if unsure."
              />
              <Input
                label="Sowing or Transplanting Date *"
                name="sowingDate"
                type="date"
                value={sowingDate}
                onChange={(e) => setSowingDate(e.target.value)}
                error={errors.sowingDate}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Soil Type (if known)"
                value={soilType}
                onChange={(e) => setSoilType(e.target.value)}
                options={SOIL_OPTIONS}
              />
              <Select
                label="Irrigation Method (if known)"
                value={irrigationMethod}
                onChange={(e) => setIrrigationMethod(e.target.value)}
                options={IRRIGATION_OPTIONS}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setErrors({});
                    setStep(2);
                  }}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => persistDraft(3, true)}
                >
                  Save Draft
                </Button>
              </div>
              <Button type="submit" variant="primary" size="lg">
                Finish Setup &amp; Open Workspace
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}

export function OnboardingWizard() {
  const snapshot = useDemoWorkspace();
  const { user: firebaseUser } = useFirebase();
  const [completed, setCompleted] = useState(false);

  if (!snapshot.hydrated) {
    return <LoadingState label="Loading your farm setup..." />;
  }

  if (!snapshot.ok) {
    return (
      <ErrorState
        title="Storage Unavailable"
        description={snapshot.error}
        onRetry={notifyDemoStoreChanged}
      />
    );
  }

  if (completed) {
    const pendingPublicScan = loadPendingPublicScan();
    return (
      <Card>
        <CardHeader
          title="Farm & Crop Cycle Setup Complete"
          description="Your farmer profile, farm plot, and first crop cycle are ready."
          action={
            <StatusBadge tone="success">
              {firebaseUser ? 'Synced to Cloud' : 'Saved'}
            </StatusBadge>
          }
        />
        <div className="mt-4 space-y-4">
          {pendingPublicScan && (
            <Alert
              tone="info"
              title={`Pre-Scanned Plant Ready: ${pendingPublicScan.result.commonName}`}
            >
              Your scanned leaf image from the Overview page is saved. Open the AI Scanner below to view your full disease diagnosis, health score, and Karnataka treatment plan without re-uploading.
            </Alert>
          )}
          <div className="flex flex-wrap gap-3">
            {pendingPublicScan && (
              <Link href="/scouting/capture?fromPublicScan=1">
                <Button variant="primary">
                  View Full AI Health Report ({pendingPublicScan.result.commonName})
                </Button>
              </Link>
            )}
            <Link href="/dashboard">
              <Button variant={pendingPublicScan ? 'secondary' : 'primary'}>
                Open Farmer Dashboard
              </Button>
            </Link>
            <Link href="/farms">
              <Button variant="secondary">View Farms</Button>
            </Link>
            <Link href="/crop-cycles">
              <Button variant="outline">View Crop Cycles</Button>
            </Link>
            <Button variant="ghost" onClick={() => setCompleted(false)}>
              Add Another Farm / Cycle
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <OnboardingWizardInner
      key={snapshot.data.onboardingDraft?.savedAt ?? 'fresh'}
      initialState={snapshot.data}
      onComplete={() => setCompleted(true)}
    />
  );
}
