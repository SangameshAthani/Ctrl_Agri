import { Suspense } from 'react';
import { FarmDetailView } from '@/components/farms/FarmDetailView';
import { AppShell } from '@/components/ui/AppShell';
import { LoadingState } from '@/components/ui/States';

async function FarmDetailsLoader({
  params,
}: {
  params: Promise<{ farmId: string }>;
}) {
  const { farmId } = await params;
  return <FarmDetailView farmId={farmId} />;
}

export default function FarmDetailsPage({
  params,
}: {
  params: Promise<{ farmId: string }>;
}) {
  return (
    <AppShell workspace="farmer">
      <Suspense fallback={<LoadingState label="Loading farm details..." />}>
        <FarmDetailsLoader params={params} />
      </Suspense>
    </AppShell>
  );
}
