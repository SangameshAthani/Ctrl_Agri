import { AppShell } from '@/components/ui/AppShell';
import { PlaceholderPage } from '@/components/ui/PlaceholderPage';

export default function AdminModelStatusPage() {
  return (
    <AppShell workspace="support">
      <PlaceholderPage
        breadcrumbs={[
          { label: 'Support Workspace' },
          { label: 'Admin & Model Status' },
        ]}
        title="Admin & Model Status"
        description="Monitor service health, crop-model validation gates, and treatment-advice safety locks."
        phaseLabel="Support / Admin"
        demoNote="Treatment and chemical advice stays locked until crop-specific validation is explicitly approved."
        emptyTitle="Model validation registry not connected"
        emptyDescription="Per-crop model readiness, confidence thresholds, and audit logs will appear here."
        links={[
          {
            label: 'Update Model Gate',
            disabledReason: 'Enabled in Admin & Model Registry phase',
            variant: 'primary',
          },
          {
            label: 'View API Health JSON',
            href: '/api/health',
            variant: 'outline',
          },
        ]}
      />
    </AppShell>
  );
}
