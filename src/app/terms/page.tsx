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
        title="Terms of Use"
        description="Agronomy guidance terms, AI confidence thresholds, and safety-gated treatment policies."
      />
      <Alert tone="info" title="Agronomy & Safety Disclaimer">
        Ctrl_Agri provides AI-assisted crop observations and weather-informed
        care guidance. It does not replace qualified local agronomists, and
        chemical pesticide advice remains gated behind Pre-Harvest Interval
        (PHI) and agronomy validation checks.
      </Alert>
      <Card>
        <CardHeader title="Service Scope" />
        <p className="mt-3 text-sm leading-6 text-[var(--color-ink-muted)]">
          Always verify field conditions and follow local agricultural extension
          guidelines before applying any crop treatments.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/">
            <Button variant="outline">Back to Overview</Button>
          </Link>
          <Link href="/privacy">
            <Button variant="ghost">View Privacy Policy</Button>
          </Link>
        </div>
      </Card>
    </AppShell>
  );
}
