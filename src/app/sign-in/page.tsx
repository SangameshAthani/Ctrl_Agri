'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDemoRole } from '@/components/ui/RoleContext';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { normalizeCropIdentifier } from '@/lib/agronomy-dataset';
import type { WorkspaceRole } from '@/lib/navigation';
import {
  EMPTY_DEMO_STATE,
  loadDemoState,
  saveDemoState,
} from '@/lib/storage/demoStore';
import { loadPendingPublicScan } from '@/lib/storage/publicScanSession';
import { notifyDemoStoreChanged } from '@/lib/storage/useDemoWorkspace';
import type { SupportedCrop } from '@/types/crop';

export default function SignInPage() {
  const router = useRouter();
  const { role, setRole } = useDemoRole();
  const {
    user: firebaseUser,
    syncing,
    syncError,
    lastSyncedAt,
    signInWithGoogle,
    signOutUser,
    syncWorkspaceNow,
  } = useFirebase();

  const [contactValue, setContactValue] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    contactValue?: string;
    password?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'info' | 'success' | 'warning' | 'error';
    title: string;
    message: string;
  } | null>(null);

  function resolveRequestedCrop(): SupportedCrop | null {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = normalizeCropIdentifier(params.get('crop'));
      if (fromUrl) return fromUrl;
    }
    const existing = loadDemoState();
    return existing.ok && existing.data.onboardingDraft?.cycle?.crop
      ? existing.data.onboardingDraft.cycle.crop
      : null;
  }

  function hasPendingGuestScan(): boolean {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('fromPublicScan') === '1') return true;
    }
    return Boolean(loadPendingPublicScan());
  }

  async function handleGoogleSignIn() {
    setStatusMessage(null);
    const requestedCrop = resolveRequestedCrop();
    const pendingScan = hasPendingGuestScan();
    const signedIn = await signInWithGoogle();
    if (signedIn) {
      if (signedIn.email === 'sangmeshathani6@gmail.com') {
        setRole('admin');
      }
      setStatusMessage({
        tone: 'success',
        title: 'Signed in with Google',
        message: `Connected as ${signedIn.displayName || signedIn.email || signedIn.uid}. Your farm workspace is connected to Cloud Firestore.`,
      });
      const current = loadDemoState();
      const hasProfile =
        current.ok &&
        Boolean(current.data.profile) &&
        current.data.cropCycles.length > 0;
      if (pendingScan) {
        router.push('/scouting/capture?fromPublicScan=1');
      } else if (requestedCrop) {
        if (current.ok && current.data.profile) {
          router.push(`/crop-cycles/new?crop=${encodeURIComponent(requestedCrop)}`);
        } else {
          router.push(`/create-account?crop=${encodeURIComponent(requestedCrop)}`);
        }
      } else if (hasProfile) {
        router.push('/dashboard');
      } else {
        router.push('/create-account');
      }
    }
  }

  function prepareUserOnboardingDraft(
    contactInput: string,
    requestedCrop: SupportedCrop | null
  ) {
    const trimmed = contactInput.trim();
    const isEmail = trimmed.includes('@');
    const existing = loadDemoState();
    const baseState = existing.ok ? existing.data : EMPTY_DEMO_STATE;

    if (baseState.profile && baseState.cropCycles.length > 0 && !requestedCrop) {
      return true;
    }

    const nextState = {
      ...baseState,
      onboardingDraft: {
        step: 1 as const,
        ...baseState.onboardingDraft,
        profile: {
          ...baseState.onboardingDraft?.profile,
          contactType: (isEmail ? 'email' : 'phone') as 'email' | 'phone',
          contactValue: trimmed,
          preferredLanguage:
            baseState.onboardingDraft?.profile?.preferredLanguage ?? 'en',
        },
        cycle: {
          ...baseState.onboardingDraft?.cycle,
          ...(requestedCrop ? { crop: requestedCrop } : {}),
        },
        savedAt: new Date().toISOString(),
      },
    };

    const saved = saveDemoState(nextState);
    if (saved.ok) {
      notifyDemoStoreChanged();
    }
    return Boolean(baseState.profile && baseState.cropCycles.length > 0);
  }

  async function handleSignInSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatusMessage(null);

    const nextErrors: { contactValue?: string; password?: string } = {};
    if (contactValue.trim().length < 3) {
      nextErrors.contactValue =
        'Enter your registered phone number or email address.';
    }
    if (password.length < 6) {
      nextErrors.password =
        'Enter your passcode or password (at least 6 characters).';
    }
    if (nextErrors.contactValue || nextErrors.password) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const requestedCrop = resolveRequestedCrop();

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactValue: contactValue.trim(),
          password,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as {
          user?: { role?: WorkspaceRole };
        };
        const authenticatedRole = data.user?.role ?? role;
        setRole(authenticatedRole);
        const pendingScan = hasPendingGuestScan();
        const hasSetup = prepareUserOnboardingDraft(contactValue, requestedCrop);
        if (authenticatedRole !== 'farmer') {
          router.push('/support/review-queue');
        } else if (pendingScan) {
          router.push('/scouting/capture?fromPublicScan=1');
        } else if (requestedCrop) {
          const current = loadDemoState();
          if (current.ok && current.data.profile) {
            router.push(`/crop-cycles/new?crop=${encodeURIComponent(requestedCrop)}`);
          } else {
            router.push(`/create-account?crop=${encodeURIComponent(requestedCrop)}`);
          }
        } else if (hasSetup) {
          router.push('/dashboard');
        } else {
          router.push('/create-account');
        }
        return;
      }

      const errorPayload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      setStatusMessage({
        tone: 'error',
        title: 'Sign-in failed • ಸೈನ್-ಇನ್ ವಿಫಲವಾಗಿದೆ',
        message:
          errorPayload.error ??
          'Unable to verify credentials. Please check your phone/email and password or sign in with Google.',
      });
    } catch {
      setStatusMessage({
        tone: 'error',
        title: 'Network Error • ನೆಟ್‌ವರ್ಕ್ ದೋಷ',
        message:
          'Could not connect to the authentication service. Please check your internet connection and try again.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell workspace="public">
      <PageHeader
        breadcrumbs={[{ label: 'Ctrl_Agri', href: '/' }, { label: 'Sign in' }]}
        title="Sign in to Ctrl_Agri"
        description="Access your farms, crop cycles, live field weather, and weekly scouting records."
      />

      {statusMessage && (
        <Alert tone={statusMessage.tone} title={statusMessage.title}>
          {statusMessage.message}
        </Alert>
      )}

      {syncError && (
        <Alert
          tone="warning"
          title="Cloud Sync Notice • ಕ್ಲೌಡ್ ಸಿಂಕ್ ಸೂಚನೆ"
        >
          {syncError}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Account Sign In"
            description="Sign in with Google via Firebase Authentication or use your registered phone/email credentials."
            action={
              <StatusBadge tone={firebaseUser ? 'success' : 'neutral'}>
                {firebaseUser ? 'Cloud Synced' : 'Not Signed In'}
              </StatusBadge>
            }
          />

          <div className="mt-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
            <p className="text-sm font-bold text-[var(--color-ink)]">
              Google Account &amp; Cloud Firestore Sync
            </p>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              {firebaseUser
                ? `Signed in as ${firebaseUser.displayName || firebaseUser.email || firebaseUser.uid}${lastSyncedAt ? ` • Last synced at ${lastSyncedAt}` : ''}`
                : 'Authenticate with Google to automatically persist and isolate your farm profile, crop cycles, and scouting visits in Cloud Firestore.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {!firebaseUser ? (
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleGoogleSignIn}
                >
                  Continue with Google
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={syncing}
                    onClick={() => void syncWorkspaceNow()}
                  >
                    {syncing ? 'Syncing to Cloud...' : 'Sync Workspace Now'}
                  </Button>
                  <Link href="/dashboard">
                    <Button type="button" variant="secondary">
                      Open Dashboard
                    </Button>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void signOutUser()}
                  >
                    Sign Out
                  </Button>
                </>
              )}
            </div>
          </div>

          <form
            className="mt-4 space-y-4 border-t border-[var(--color-border)] pt-4"
            onSubmit={handleSignInSubmit}
            noValidate
          >
            <Input
              label="Phone or Email"
              name="contactValue"
              placeholder="Enter your mobile number or email address"
              value={contactValue}
              onChange={(e) => setContactValue(e.target.value)}
              error={fieldErrors.contactValue}
            />
            <Input
              label="Passcode or Password"
              name="password"
              type="password"
              placeholder="Enter your password (min. 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
            />
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" variant="secondary" disabled={submitting}>
                {submitting ? 'Signing in...' : 'Sign in with Phone / Email'}
              </Button>
              <Link href="/create-account">
                <Button variant="ghost">New Farmer? Create Account</Button>
              </Link>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader
            title="New to Ctrl_Agri?"
            description="Set up your farmer profile, register your land plot, and start your first tomato, rice, or cotton crop cycle in under two minutes."
          />
          <div className="mt-4 space-y-4">
            <ul className="space-y-2.5 text-sm text-[var(--color-ink-muted)]">
              <li>
                • <strong className="text-[var(--color-ink)]">Stage-Aware Crop Plans:</strong>{' '}
                Automatic Days After Sowing (DAS) tracking with reviewed irrigation, nutrient, and preventive care tasks.
              </li>
              <li>
                • <strong className="text-[var(--color-ink)]">Live Microclimate Alerts:</strong>{' '}
                Hyper-local Open-Meteo temperature, humidity, wind spray-drift, and leaf wetness risk for your GPS coordinates or district.
              </li>
              <li>
                • <strong className="text-[var(--color-ink)]">Gemini AI Leaf Diagnosis:</strong>{' '}
                Upload 5–6 field leaf photos for structured pathology diagnosis and bilingual English &amp; Kannada guidance.
              </li>
            </ul>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link href="/create-account">
                <Button variant="primary">Create Farm Account</Button>
              </Link>
              {role !== 'farmer' && (
                <Link href="/support/review-queue">
                  <Button variant="secondary">Open Support Workspace</Button>
                </Link>
              )}
            </div>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
