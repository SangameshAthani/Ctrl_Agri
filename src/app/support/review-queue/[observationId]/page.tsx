import { Suspense } from 'react';
import { AppShell } from '@/components/ui/AppShell';
import { PlaceholderMedia } from '@/components/ui/PlaceholderMedia';
import { PlaceholderPage } from '@/components/ui/PlaceholderPage';
import { LoadingState } from '@/components/ui/States';

async function ReviewObservationContent({
  params,
}: {
  params: Promise<{ observationId: string }>;
}) {
  const { observationId } = await params;

  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'Support Workspace' },
        { label: 'Expert Review Queue', href: '/support/review-queue' },
        { label: observationId },
      ]}
      title={`Review Observation (${observationId})`}
      description="Inspect submitted sample photos, AI confidence/uncertainty notes, and record expert-reviewed guidance."
      phaseLabel="Support / Expert"
      demoNote={`Demo-only expert review placeholder for observation "${observationId}".`}
      emptyTitle="No live observation record attached"
      emptyDescription="When scouting uploads are connected, experts can approve, request retakes, or add verified notes here."
      links={[
        {
          label: 'Submit Review',
          disabledReason: 'Enabled in Expert Review phase',
          variant: 'primary',
        },
        {
          label: 'Back to Review Queue',
          href: '/support/review-queue',
          variant: 'outline',
        },
      ]}
    >
      <div className="max-w-md">
        <PlaceholderMedia
          label={`Observation ${observationId}`}
          aspectLabel="Submitted leaf sample placeholder"
        />
      </div>
    </PlaceholderPage>
  );
}

export default function ReviewObservationPage({
  params,
}: {
  params: Promise<{ observationId: string }>;
}) {
  return (
    <AppShell workspace="support">
      <Suspense fallback={<LoadingState label="Loading observation..." />}>
        <ReviewObservationContent params={params} />
      </Suspense>
    </AppShell>
  );
}
