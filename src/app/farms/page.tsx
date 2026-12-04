'use client';

import Link from 'next/link';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AGRI_IMAGES, AgriFeatureIcon } from '@/components/ui/CropVisuals';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatAreaWithNormalized } from '@/lib/agronomy/units';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';

export default function FarmsPage() {
  const snapshot = useDemoWorkspace();
  const farms = snapshot.ok ? snapshot.data.farms : [];

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'My Farms' },
        ]}
        title="My Farm Plots"
        description="View your registered farm plots, land area, and planted crops."
        actions={
          <Link href="/create-account">
            <Button variant="primary" className="gap-2">
              <AgriFeatureIcon name="farm" className="h-5 w-5" />
              <span>+ Add Farm Plot</span>
            </Button>
          </Link>
        }
      />

      {!snapshot.hydrated ? (
        <LoadingState label="Loading saved farms..." />
      ) : farms.length === 0 ? (
        <EmptyState
          title="No farms saved yet"
          description="Set up your first farm with land area in acres, guntas, or hectares."
          action={
            <Link href="/create-account">
              <Button variant="primary">Add Farm</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {farms.map((farm) => (
            <Card key={farm.id} className="overflow-hidden p-0">
              <div className="relative h-32 w-full overflow-hidden bg-[var(--color-forest-900)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={AGRI_IMAGES.heroFarmCanopy}
                  alt={`${farm.name} farm landscape`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2 text-white">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-white/20 backdrop-blur-xs">
                      <AgriFeatureIcon name="farm" className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-lg font-extrabold text-white">
                        {farm.name}
                      </h2>
                      <p className="text-xs font-semibold text-white/90">
                        {formatAreaWithNormalized(farm.area, farm.areaUnit)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone="success">Active Plot</StatusBadge>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                <Link href={`/farms/${farm.id}`}>
                  <Button variant="primary">View Farm Details</Button>
                </Link>
                <Link href="/crop-cycles">
                  <Button variant="secondary">My Crops</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
