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
        title="Privacy Policy"
        description="How farm records, location coordinates, and scouting photos are protected in Ctrl_Agri."
      />
      <Alert tone="info" title="Farmer Data Ownership & Isolation">
        Your farm profile, crop cycles, and scouting history are isolated to your
        authenticated account and protected by strict Cloud Firestore security
        rules.
      </Alert>
      <Card>
        <CardHeader title="Data Protection Principles" />
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--color-ink-muted)]">
          <li>Farm details and crop photos belong to your farmer account.</li>
          <li>Private API keys and credentials are never stored in browser code.</li>
          <li>Uploaded plant images are processed solely for agronomic diagnosis and weekly crop history comparison.</li>
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/">
            <Button variant="outline">Back to Overview</Button>
          </Link>
          <Link href="/terms">
            <Button variant="ghost">View Terms of Use</Button>
          </Link>
        </div>
      </Card>
    </AppShell>
  );
}
