'use client';

import Link from 'next/link';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { CropIllustration } from '@/components/ui/CropVisuals';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CROP_CATALOG } from '@/types/crop';

export default function WelcomePage() {
  return (
    <AppShell workspace="public">
      <PageHeader
        breadcrumbs={[{ label: 'Ctrl_Agri' }, { label: 'Overview' }]}
        title="Calm, field-ready crop monitoring"
        description="Track crop age in Days After Sowing (DAS), receive live hyper-local microclimate advisories, follow reviewed care schedules, and run Gemini AI weekly leaf checks for tomato, rice, and cotton."
        actions={
          <>
            <Link href="/create-account">
              <Button variant="primary">Create Farm Account</Button>
            </Link>
            <Link href="/sign-in">
              <Button variant="outline">Sign in</Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-6 md:grid-cols-3">
        {CROP_CATALOG.map((crop) => (
          <Card key={crop.id}>
            <div className="flex items-start gap-3.5">
              <CropIllustration crop={crop.id} className="h-14 w-14 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[var(--color-ink)]">
                    {crop.label}
                  </h2>
                  <StatusBadge tone="success">Supported</StatusBadge>
                </div>
                <p className="mt-1.5 text-sm text-[var(--color-ink-muted)]">
                  {crop.typicalCycleDays}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/create-account">
                <Button variant="primary">Start {crop.label} Cycle</Button>
              </Link>
              <Link href="/sign-in">
                <Button variant="ghost">Sign in to Existing Farm</Button>
              </Link>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader
          title="Get Started with Ctrl_Agri"
          description="Sign in with your Google account or register your farm profile to track crop cycles, live Open-Meteo field weather, and bilingual English & Kannada Gemini AI scouting reports."
        />
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/create-account">
            <Button variant="primary">Set Up Farm &amp; First Crop Cycle</Button>
          </Link>
          <Link href="/sign-in">
            <Button variant="secondary">Sign In to Account</Button>
          </Link>
          <Link href="/privacy">
            <Button variant="ghost">Privacy Policy</Button>
          </Link>
          <Link href="/terms">
            <Button variant="ghost">Terms of Use</Button>
          </Link>
        </div>
      </Card>
    </AppShell>
  );
}
