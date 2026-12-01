import Link from 'next/link';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { CropIllustration } from '@/components/ui/CropVisuals';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CROP_CATALOG } from '@/types/crop';

export default function WelcomePage() {
  return (
    <AppShell workspace="public">
      <PageHeader
        breadcrumbs={[{ label: 'Ctrl_Agri' }, { label: 'Overview' }]}
        title="Calm, field-ready crop monitoring"
        description="Track crop age in Days After Sowing (DAS), follow reviewed care schedules, and record weekly plant samples for tomato, rice, and cotton."
        actions={
          <>
            <Link href="/dashboard">
              <Button variant="primary">Open Farmer Demo</Button>
            </Link>
            <Link href="/sign-in">
              <Button variant="outline">Sign in</Button>
            </Link>
          </>
        }
      />

      <Alert tone="info" title="Demo & Safety Notice">
        This build provides the full route structure and navigation shell with
        clearly labelled demo placeholders. AI diagnostics and chemical
        treatment advice remain disabled/demo-only until agronomy-validated.
      </Alert>

      <div className="grid gap-6 md:grid-cols-3">
        {CROP_CATALOG.map((crop) => (
          <Card key={crop.id}>
            <div className="flex items-start gap-3.5">
              <CropIllustration crop={crop.id} className="h-14 w-14 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[var(--color-ink)]">
                    {crop.label}
                  </h2>
                  <StatusBadge tone="success">Supported</StatusBadge>
                </div>
                <p className="mt-1.5 text-sm text-[var(--color-ink-muted)]">
                  {crop.typicalCycleDays}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader
          title="Explore Ctrl_Agri Workspaces"
          description="Public pages and the Farmer Workspace are open for preview. Support/Expert routes are hidden from ordinary farmer accounts."
        />
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/dashboard">
            <Button variant="secondary">Farmer Dashboard</Button>
          </Link>
          <Link href="/create-account">
            <Button variant="outline">Create Account</Button>
          </Link>
          <Link href="/privacy">
            <Button variant="ghost">Privacy Placeholder</Button>
          </Link>
          <Link href="/terms">
            <Button variant="ghost">Terms Placeholder</Button>
          </Link>
        </div>
      </Card>
    </AppShell>
  );
}
