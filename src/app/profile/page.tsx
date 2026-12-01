'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  FarmerProfileSchema,
  PREFERRED_LANGUAGES,
  type AuthContactType,
  type FarmerProfile,
} from '@/lib/schemas/onboarding';
import {
  clearDemoState,
  saveDemoState,
  type DemoWorkspaceState,
} from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';

function ProfileForm({
  storeState,
  initialProfile,
  onSaveMessage,
  onError,
}: {
  storeState: DemoWorkspaceState;
  initialProfile: FarmerProfile;
  onSaveMessage: (msg: string) => void;
  onError: (err: string | null) => void;
}) {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [name, setName] = useState(initialProfile.name);
  const [contactType, setContactType] = useState<AuthContactType>(
    initialProfile.contactType,
  );
  const [contactValue, setContactValue] = useState(initialProfile.contactValue);
  const [village, setVillage] = useState(initialProfile.village);
  const [district, setDistrict] = useState(initialProfile.district);
  const [stateName, setStateName] = useState(initialProfile.state);
  const [preferredLanguage, setPreferredLanguage] = useState(
    initialProfile.preferredLanguage,
  );

  function handleSaveProfile() {
    onError(null);
    const parsed = FarmerProfileSchema.safeParse({
      name,
      contactType,
      contactValue,
      village,
      district,
      state: stateName,
      preferredLanguage,
      coordinates: initialProfile.coordinates,
    });
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!map[key]) map[key] = issue.message;
      }
      setFieldErrors(map);
      return;
    }
    setFieldErrors({});
    const res = saveDemoState({
      ...storeState,
      profile: parsed.data,
    });
    if (!res.ok) {
      onError(res.error);
      return;
    }
    notifyDemoStoreChanged();
    onSaveMessage('Profile updated in browser local storage (demo-only).');
  }

  function handleClearDemoData() {
    const res = clearDemoState();
    if (!res.ok) {
      onError(res.error);
      return;
    }
    notifyDemoStoreChanged();
    onSaveMessage('Cleared local demo profile, farms, and crop cycles.');
  }

  return (
    <Card>
      <CardHeader
        title="Saved Profile Details"
        description="Edit any field below and save locally."
      />
      <form
        className="mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleSaveProfile();
        }}
        noValidate
      >
        <Input
          label="Full Name *"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrors.name}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Contact Method *"
            value={contactType}
            onChange={(e) => setContactType(e.target.value as AuthContactType)}
            options={[
              { value: 'phone', label: 'Phone Number' },
              { value: 'email', label: 'Email Address' },
            ]}
          />
          <Input
            label={contactType === 'phone' ? 'Phone Number *' : 'Email *'}
            type={contactType === 'phone' ? 'tel' : 'email'}
            inputMode={contactType === 'phone' ? 'tel' : 'email'}
            value={contactValue}
            onChange={(e) => setContactValue(e.target.value)}
            error={fieldErrors.contactValue}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Village / Town *"
            value={village}
            onChange={(e) => setVillage(e.target.value)}
            error={fieldErrors.village}
          />
          <Input
            label="District *"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            error={fieldErrors.district}
          />
          <Input
            label="State *"
            value={stateName}
            onChange={(e) => setStateName(e.target.value)}
            error={fieldErrors.state}
          />
        </div>
        <Select
          label="Preferred Language *"
          value={preferredLanguage}
          onChange={(e) => setPreferredLanguage(e.target.value)}
          options={PREFERRED_LANGUAGES}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
          <Button type="button" variant="outline" onClick={handleClearDemoData}>
            Reset Local Demo Data
          </Button>
          <Button type="submit" variant="primary">
            Save Profile Locally
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default function ProfileSettingsPage() {
  const snapshot = useDemoWorkspace();
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const loadError = !snapshot.ok ? snapshot.error : null;
  const errorToShow = actionError ?? loadError;
  const storeState = snapshot.ok ? snapshot.data : null;

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Profile & Settings' },
        ]}
        title="Farmer Profile & Settings"
        description="Update your contact info, location, and preferred language."
        actions={<StatusBadge tone="info">Demo Local Storage Only</StatusBadge>}
      />

      <Alert tone="info" title="Local Demo Persistence">
        Changes here are saved only in your browser’s local storage. Server
        storage will be enabled once authentication and PostgreSQL are connected.
      </Alert>

      {errorToShow && <ErrorState description={errorToShow} />}
      {saveMessage && (
        <Alert tone="success" title="Saved">
          {saveMessage}
        </Alert>
      )}

      {!snapshot.hydrated ? (
        <LoadingState label="Loading saved profile..." />
      ) : !storeState?.profile ? (
        <EmptyState
          title="No farmer profile saved yet"
          description="Complete the 3-step farmer onboarding flow to create your profile, farm, and first crop cycle."
          action={
            <Link href="/create-account">
              <Button variant="primary">Start Farmer Onboarding</Button>
            </Link>
          }
        />
      ) : (
        <ProfileForm
          key={`${storeState.profile.name}-${storeState.profile.contactValue}`}
          storeState={storeState}
          initialProfile={storeState.profile}
          onSaveMessage={setSaveMessage}
          onError={setActionError}
        />
      )}
    </AppShell>
  );
}
