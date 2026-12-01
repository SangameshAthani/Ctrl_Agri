import { Suspense } from 'react';
import { CropCycleDetailView } from '@/components/crops/CropCycleDetailView';
import { AppShell } from '@/components/ui/AppShell';
import { LoadingState } from '@/components/ui/States';

async function CropCycleLoader({
  params,
}: {
  params: Promise<{ cycleId: string }>;
}) {
  const { cycleId } = await params;
  return <CropCycleDetailView cycleId={cycleId} />;
}

export default function CropCycleDetailsPage({
  params,
}: {
  params: Promise<{ cycleId: string }>;
}) {
  return (
    <AppShell workspace="farmer">
      <Suspense fallback={<LoadingState label="Loading crop cycle..." />}>
        <CropCycleLoader params={params} />
      </Suspense>
    </AppShell>
  );
}
