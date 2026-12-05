'use client';

import React from 'react';
import { AppShell } from '@/components/ui/AppShell';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';

export default function CreateAccountPage() {
  return (
    <AppShell>
      <div className="py-2 sm:py-6">
        <OnboardingWizard />
      </div>
    </AppShell>
  );
}
