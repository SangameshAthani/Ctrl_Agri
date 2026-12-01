'use client';

import Link from 'next/link';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';

function MoreCardIcon({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]"
    >
      {children}
    </span>
  );
}

export default function MorePage() {
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'More' }]}
        title="More"
        description="Farms, crop cycles, language, reminders, and account settings."
      />

      {state?.profile && (
        <Card>
          <CardHeader
            title="Language"
            description="Choose your preferred language (English, Hindi, and Kannada supported for main screens)."
          />
          <div className="mt-4">
            <LanguageSelector />
          </div>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <div className="flex items-start gap-3.5">
            <MoreCardIcon>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3V7z" />
                <path d="M9 4v13M15 7v13" />
              </svg>
            </MoreCardIcon>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-[var(--color-ink)]">
                My Farms
              </h2>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                View or add your farm plots and land sizes.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link href="/farms">
              <Button variant="secondary" fullWidth>
                Open Farms
              </Button>
            </Link>
          </div>
        </Card>

        <Card>
          <div className="flex items-start gap-3.5">
            <MoreCardIcon>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
                <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
              </svg>
            </MoreCardIcon>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-[var(--color-ink)]">
                My Crop Cycles
              </h2>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                Manage tomato, rice, and cotton plantings.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link href="/crop-cycles">
              <Button variant="secondary" fullWidth>
                Open Crop Cycles
              </Button>
            </Link>
          </div>
        </Card>

        <Card>
          <div className="flex items-start gap-3.5">
            <MoreCardIcon>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </MoreCardIcon>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-[var(--color-ink)]">
                Reminders &amp; Alerts
              </h2>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                View upcoming check reminders.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link href="/notifications">
              <Button variant="outline" fullWidth>
                Open Notifications
              </Button>
            </Link>
          </div>
        </Card>

        <Card>
          <div className="flex items-start gap-3.5">
            <MoreCardIcon>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20c0-3.5 3.5-6 8-6s8 2.5 8 6" />
              </svg>
            </MoreCardIcon>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-[var(--color-ink)]">
                Profile &amp; Settings
              </h2>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                Update your name, contact, or village details.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link href="/profile">
              <Button variant="outline" fullWidth>
                Open Profile
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Help & Account"
          description="Need to switch accounts or sign out?"
        />
        <div className="mt-4 space-y-4">
          <Alert tone="info" title="About Ctrl_Agri">
            Ctrl_Agri helps you track your crop week by week. It does not
            replace a qualified agronomist and never shows unverified chemical
            advice.
          </Alert>
          <div className="flex flex-wrap gap-3">
            <Link href="/sign-in">
              <Button variant="outline">Sign out / Switch Account</Button>
            </Link>
            <Link href="/privacy">
              <Button variant="ghost">Privacy</Button>
            </Link>
            <Link href="/terms">
              <Button variant="ghost">Terms</Button>
            </Link>
          </div>
        </div>
      </Card>
    </AppShell>
  );
}
