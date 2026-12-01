'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState } from '@/components/ui/States';

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Ctrl_Agri route error:', error);
  }, [error]);

  return (
    <AppShell workspace="public">
      <PageHeader
        breadcrumbs={[{ label: 'Ctrl_Agri', href: '/' }, { label: 'Error' }]}
        title="Something went wrong"
        description="An unexpected error interrupted this page."
      />
      <ErrorState
        title="Unable to render this view"
        description="You can try reloading this section or return to a safe starting page."
        onRetry={reset}
      />
      <div className="flex flex-wrap gap-3">
        <Link href="/">
          <Button variant="outline">Back to Welcome</Button>
        </Link>
        <Link href="/dashboard">
          <Button variant="secondary">Farmer Dashboard</Button>
        </Link>
      </div>
    </AppShell>
  );
}
