import { ScoutingCaptureFlow } from '@/components/scouting/ScoutingCaptureFlow';
import { AppShell } from '@/components/ui/AppShell';
import { PageHeader } from '@/components/ui/PageHeader';

export default function CaptureSamplesPage() {
  return (
    <AppShell workspace="farmer">
      <PageHeader
        breadcrumbs={[
          { label: 'Home', href: '/dashboard' },
          { label: 'Check Crop', href: '/scouting' },
          { label: 'Check My Crop' },
        ]}
        title="Check My Crop"
        description="Add 5 clear leaf photos from different plants."
      />
      <ScoutingCaptureFlow />
    </AppShell>
  );
}
