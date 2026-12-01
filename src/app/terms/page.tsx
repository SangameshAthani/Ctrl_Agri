import Link from 'next/link';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export default function TermsPage() {
  return (
    <AppShell workspace="public">
      <PageHeader
        breadcrumbs={[{ label: 'Ctrl_Agri', href: '/' }, { label: 'Terms' }]}
        title="Terms of Use (Placeholder)"
        description="Draft terms covering agronomy guidance and AI uncertainty."
      />
      <Alert tone="warning" title="Legal & Agronomy Disclaimer Placeholder">
        Ctrl_Agri does not replace qualified local agronomists. Unvalidated AI
        outputs are never presented as confirmed diagnoses, and chemical advice
        remains disabled until validated.
      </Alert>
      <Card>
        <CardHeader title="Planned Service Scope" />
        <p className="mt-3 text-sm leading-6 text-[var(--color-ink-muted)]">
          Final terms will be published prior to production release.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/">
            <Button variant="outline">Back to Overview</Button>
          </Link>
          <Link href="/privacy">
            <Button variant="ghost">View Privacy Placeholder</Button>
          </Link>
        </div>
      </Card>
    </AppShell>
  );
}
