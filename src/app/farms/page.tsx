'use client';

import Link from 'next/link';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';

export default function FarmsPage() {
  const snapshot = useDemoWorkspace();
  const farms = snapshot.ok ? snapshot.data.farms : [];

  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Farms' },
        ]}
        title="Farms"
        description="Manage your farm locations, land area, and linked crop cycles."
        actions={
          <Link href="/create-account">
            <Button variant="primary">Add Farm via Onboarding</Button>
          </Link>
        }
      />

      <Alert tone="info" title="Demo Local Persistence">
        Farms listed here are saved locally in your browser until backend
        persistence is connected.
      </Alert>

      {!snapshot.hydrated ? (
        <LoadingState label="Loading saved farms..." />
      ) : farms.length === 0 ? (
        <EmptyState
          title="No farms saved yet"
          description="Complete onboarding to add your first farm with land area in acres, guntas, or hectares."
          action={
            <Link href="/create-account">
              <Button variant="primary">Start Farmer Onboarding</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {farms.map((farm) => (
            <Card key={farm.id}>
              <CardHeader
                title={farm.name}
                description={`${farm.area} ${farm.areaUnit}`}
                action={<StatusBadge tone="success">Saved Locally</StatusBadge>}
              />
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/farms/${farm.id}`}>
                  <Button variant="outline">View Farm Details</Button>
                </Link>
                <Link href="/crop-cycles">
                  <Button variant="secondary">Crop Cycles</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
