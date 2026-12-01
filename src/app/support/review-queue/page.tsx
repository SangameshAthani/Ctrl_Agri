import { AppShell } from '@/components/ui/AppShell';
import { PlaceholderPage } from '@/components/ui/PlaceholderPage';

export default function ExpertReviewQueuePage() {
  return (
    <AppShell workspace="support">
      <PlaceholderPage
        breadcrumbs={[
          { label: 'Support Workspace' },
          { label: 'Expert Review Queue' },
        ]}
        title="Expert Review Queue"
        description="Review flagged plant/leaf observations with low AI confidence or farmer review requests."
        phaseLabel="Support / Expert"
        demoNote="This route is hidden from ordinary farmer accounts and requires an Expert or Admin role."
        emptyTitle="No observations waiting for review"
        emptyDescription="Flagged scouting samples will appear here for agronomy verification."
        links={[
          {
            label: 'Preview Sample Observation',
            href: '/support/review-queue/obs-demo-01',
            variant: 'primary',
          },
          {
            label: 'Agronomy Schedules',
            href: '/support/schedules',
            variant: 'outline',
          },
        ]}
      />
    </AppShell>
  );
}
