'use client';

import Link from 'next/link';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import {
  AGRI_IMAGES,
  AgriFeatureIcon,
} from '@/components/ui/CropVisuals';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';

export default function MorePage() {
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'More' }]}
        title="All Farm Tools & Settings"
        description="Tap any visual tile to open your farms, crops, field visits, or language settings."
      />

      {state?.profile && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[var(--color-leaf-500)] bg-[var(--color-leaf-50)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={AGRI_IMAGES.farmerAvatarPortrait}
                  alt={`${state.profile.name} profile avatar`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
                  {state.profile.name}
                </h2>
                <p className="text-xs font-semibold text-[var(--color-ink-muted)]">
                  {state.profile.district}, {state.profile.state}
                </p>
              </div>
            </div>
            <LanguageSelector />
          </div>
        </Card>
      )}

      {/* Visual Icon Navigation Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="flex flex-col justify-between">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-forest-900)] text-white">
              <AgriFeatureIcon name="scan-plant" className="h-7 w-7" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
                Scan My Plant
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)]">
                Camera plant ID &amp; leaf health check
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link href="/scouting/capture">
              <Button variant="primary" fullWidth>
                Open Scanner
              </Button>
            </Link>
          </div>
        </Card>

        <Card className="flex flex-col justify-between">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[#FEF3C7] text-[#B45309]">
              <AgriFeatureIcon name="field-visit" className="h-7 w-7" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
                Field Visit (6 Samples)
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)]">
                Test 6 plant samples with Pl@ntNet
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link href="/scouting">
              <Button variant="secondary" fullWidth>
                Open Field Visit
              </Button>
            </Link>
          </div>
        </Card>

        <Card className="flex flex-col justify-between">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]">
              <AgriFeatureIcon name="farm" className="h-7 w-7" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
                My Farms
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)]">
                View or add farm plots &amp; land sizes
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

        <Card className="flex flex-col justify-between">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]">
              <AgriFeatureIcon name="my-crops" className="h-7 w-7" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
                My Crop Cycles
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)]">
                Manage planted crops &amp; sowing dates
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

        <Card className="flex flex-col justify-between">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[#EFF6FF] text-[#1E40AF]">
              <AgriFeatureIcon name="bell" className="h-7 w-7" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
                Reminders &amp; Alerts
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)]">
                Upcoming watering &amp; check reminders
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link href="/notifications">
              <Button variant="outline" fullWidth>
                Open Reminders
              </Button>
            </Link>
          </div>
        </Card>

        <Card className="flex flex-col justify-between">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]">
              <AgriFeatureIcon name="crop-health" className="h-7 w-7" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
                Profile &amp; Settings
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[var(--color-ink-muted)]">
                Update name, contact, or district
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
          title="Account & Legal"
          description="Switch accounts or view privacy and terms."
        />
        <div className="mt-4 flex flex-wrap gap-3">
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
      </Card>
    </AppShell>
  );
}
