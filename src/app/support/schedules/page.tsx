import { AppShell } from '@/components/ui/AppShell';
import { PlaceholderPage } from '@/components/ui/PlaceholderPage';

export default function AgronomyScheduleManagementPage() {
  return (
    <AppShell workspace="support">
      <PlaceholderPage
        breadcrumbs={[
          { label: 'Support Workspace' },
          { label: 'Agronomy Schedules' },
        ]}
        title="Agronomy Schedule Management"
        description="Author, review, and publish validated crop-care schedules for tomato, rice, and cotton."
        phaseLabel="Support / Agronomy"
        demoNote="Only validated schedules should be promoted from draft/demo to farmer-facing care plans."
        emptyTitle="No draft schedules in editor"
        emptyDescription="Stage-based DAS schedules for tomato, rice, and cotton will be managed here."
        links={[
          {
            label: 'Create Draft Schedule',
            disabledReason: 'Enabled in Agronomy CMS phase',
            variant: 'primary',
          },
          {
            label: 'Expert Review Queue',
            href: '/support/review-queue',
            variant: 'outline',
          },
        ]}
      />
    </AppShell>
  );
}
