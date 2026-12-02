import { Suspense } from 'react';
import { ReviewObservationView } from '@/components/support/ReviewObservationView';
import { AppShell } from '@/components/ui/AppShell';
import { LoadingState } from '@/components/ui/States';

export default function ReviewObservationPage() {
  return (
    <AppShell workspace="support">
      <Suspense fallback={<LoadingState label="Loading observation..." />}>
        <ReviewObservationView />
      </Suspense>
    </AppShell>
  );
}
