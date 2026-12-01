import Link from 'next/link';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export default function PrivacyPage() {
  return (
    <AppShell workspace="public">
      <PageHeader
        breadcrumbs={[{ label: 'Ctrl_Agri', href: '/' }, { label: 'Privacy' }]}
        title="Privacy Policy (Placeholder)"
        description="Draft overview of how farm records and scouting photos will be handled."
      />
      <Alert tone="warning" title="Legal Placeholder">
        This is a placeholder document for development and must be reviewed
        before public launch.
      </Alert>
      <Card>
        <CardHeader title="Planned Data Principles" />
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--color-ink-muted)]">
          <li>Farm details and crop photos belong to the farmer account.</li>
          <li>Private API keys and credentials are never stored in browser code.</li>
          <li>Uploaded plant images are stored in private object storage with signed access.</li>
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/">
            <Button variant="outline">Back to Overview</Button>
          </Link>
          <Link href="/terms">
            <Button variant="ghost">View Terms Placeholder</Button>
          </Link>
        </div>
      </Card>
    </AppShell>
  );
}
