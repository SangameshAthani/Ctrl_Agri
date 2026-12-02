import { Suspense } from 'react';
import { EditCropCycleView } from '@/components/crops/EditCropCycleView';
import { AppShell } from '@/components/ui/AppShell';
import { LoadingState } from '@/components/ui/States';

export default function EditCropCyclePage() {
  return (
    <AppShell workspace="farmer">
      <Suspense fallback={<LoadingState label="Loading crop cycle editor..." />}>
        <EditCropCycleView />
      </Suspense>
    </AppShell>
  );
}
