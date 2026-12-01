import { AppShell } from '@/components/ui/AppShell';
import { PlaceholderPage } from '@/components/ui/PlaceholderPage';

export default function NewCropCyclePage() {
  return (
    <AppShell workspace="farmer">
      <PlaceholderPage
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Crop Cycles', href: '/crop-cycles' },
          { label: 'Create Crop Cycle' },
        ]}
        title="Create Crop Cycle"
        description="Enter crop (tomato, rice, cotton), variety, land area and unit, sowing date, soil type, and irrigation method."
        phaseLabel="Demo Shell"
        demoNote="Form submission is disabled until crop cycle persistence is implemented."
        emptyTitle="Crop cycle form coming in next phase"
        emptyDescription="Validated inputs for tomato, rice, and cotton will live here."
        links={[
          {
            label: 'Save Cycle',
            disabledReason: 'Enabled in Crop Cycle phase',
            variant: 'primary',
          },
          {
            label: 'Back to Crop Cycles',
            href: '/crop-cycles',
            variant: 'outline',
          },
        ]}
      />
    </AppShell>
  );
}
