import Link from 'next/link';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/States';

export default function NotFound() {
  return (
    <AppShell workspace="public">
      <PageHeader
        breadcrumbs={[{ label: 'Ctrl_Agri', href: '/' }, { label: 'Not Found' }]}
        title="Page not found (404)"
        description="The page you requested does not exist or may have moved."
      />
      <EmptyState
        title="We could not find that route"
        description="Check the web address, or return to the welcome page or your farmer dashboard."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/">
              <Button variant="primary">Welcome Overview</Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="outline">Farmer Dashboard</Button>
            </Link>
          </div>
        }
      />
    </AppShell>
  );
}
