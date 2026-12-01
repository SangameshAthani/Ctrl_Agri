import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { AppShell } from '@/components/ui/AppShell';
import { PageHeader } from '@/components/ui/PageHeader';

export default function CreateAccountPage() {
  return (
    <AppShell workspace="public">
      <PageHeader
        breadcrumbs={[
          { label: 'Ctrl_Agri', href: '/' },
          { label: 'Farmer Onboarding' },
        ]}
        title="Farmer Setup & Onboarding"
        description="Set up your profile, add a farm, and start your first tomato, rice, or cotton crop cycle."
      />
      <OnboardingWizard />
    </AppShell>
  );
}
