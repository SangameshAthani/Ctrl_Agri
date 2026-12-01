import { Suspense } from 'react';
import { AppShell } from '@/components/ui/AppShell';
import { PlaceholderPage } from '@/components/ui/PlaceholderPage';
import { LoadingState } from '@/components/ui/States';

async function EditCropCycleContent({
  params,
}: {
  params: Promise<{ cycleId: string }>;
}) {
  const { cycleId } = await params;

  return (
    <PlaceholderPage
      breadcrumbs={[
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'Crop Cycles', href: '/crop-cycles' },
        { label: cycleId, href: `/crop-cycles/${cycleId}` },
        { label: 'Edit' },
      ]}
      title={`Edit Crop Cycle (${cycleId})`}
      description="Update variety, sowing/transplanting date, land area, soil type, or irrigation method."
      phaseLabel="Demo Shell"
      demoNote="Editing is disabled until crop cycle persistence is implemented."
      emptyTitle="Edit form coming in next phase"
      emptyDescription="Changes to sowing date will automatically recalculate Days After Sowing (DAS)."
      links={[
        {
          label: 'Save Changes',
          disabledReason: 'Enabled in Crop Cycle phase',
          variant: 'primary',
        },
        {
          label: 'Back to Details',
          href: `/crop-cycles/${cycleId}`,
          variant: 'outline',
        },
      ]}
    />
  );
}

export default function EditCropCyclePage({
  params,
}: {
  params: Promise<{ cycleId: string }>;
}) {
  return (
    <AppShell workspace="farmer">
      <Suspense fallback={<LoadingState label="Loading crop cycle editor..." />}>
        <EditCropCycleContent params={params} />
      </Suspense>
    </AppShell>
  );
}
