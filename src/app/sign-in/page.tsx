'use client';

import Link from 'next/link';
import { Alert } from '@/components/ui/Alert';
import { AppShell } from '@/components/ui/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDemoRole } from '@/components/ui/RoleContext';
import { Select } from '@/components/ui/Select';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { WorkspaceRole } from '@/lib/navigation';

export default function SignInPage() {
  const { role, setRole } = useDemoRole();

  return (
    <AppShell workspace="public">
      <PageHeader
        breadcrumbs={[{ label: 'Ctrl_Agri', href: '/' }, { label: 'Sign in' }]}
        title="Sign in to Ctrl_Agri"
        description="Access your farms, crop cycles, and weekly scouting records."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Account Sign In"
            description="Authentication will connect to PostgreSQL sessions in the Auth phase."
          />
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => e.preventDefault()}
            noValidate
          >
            <Input
              label="Phone or Email"
              placeholder="e.g., farmer@example.com"
              disabled
              hint="Input disabled until server authentication is enabled."
            />
            <Input
              label="Passcode or Password"
              type="password"
              placeholder="••••••••"
              disabled
            />
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" disabled>
                Sign in (Disabled in Phase 2)
              </Button>
              <Link href="/create-account">
                <Button variant="outline">Create account</Button>
              </Link>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Demo Role Preview"
            description="Switch preview roles to test navigation boundaries. Real apps enforce roles on the server."
            action={<StatusBadge tone="info">Current: {role}</StatusBadge>}
          />
          <div className="mt-4 space-y-4">
            <Select
              label="Active Preview Role"
              value={role}
              onChange={(e) => setRole(e.target.value as WorkspaceRole)}
              options={[
                { value: 'farmer', label: 'Farmer (Ordinary Account)' },
                { value: 'expert', label: 'Agronomy Expert (Support)' },
                { value: 'admin', label: 'Administrator (Support)' },
              ]}
              hint="Ordinary farmer accounts cannot see or open Support/Expert routes."
            />
            <Alert tone="warning" title="Role Boundary">
              When set to <strong>Farmer</strong>, visiting{' '}
              <code>/support/review-queue</code> shows a 403 Restricted Access
              screen.
            </Alert>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/dashboard">
                <Button variant="primary">Go to Farmer Workspace</Button>
              </Link>
              {role !== 'farmer' && (
                <Link href="/support/review-queue">
                  <Button variant="secondary">Go to Support Workspace</Button>
                </Link>
              )}
            </div>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
