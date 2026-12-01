'use client';

import { useState } from 'react';
import { Alert } from './Alert';
import { Button } from './Button';
import { Card, CardHeader } from './Card';
import { Dialog } from './Dialog';
import { Input } from './Input';
import { PageHeader } from './PageHeader';
import { PlaceholderMedia } from './PlaceholderMedia';
import { Select } from './Select';
import { EmptyState, ErrorState, LoadingState } from './States';
import { StatusBadge } from './StatusBadge';
import { DataTable, type TableColumn } from './Table';

interface TokenSample {
  name: string;
  token: string;
  usage: string;
}

const TOKEN_ROWS: readonly TokenSample[] = [
  {
    name: 'Warm White Canvas',
    token: '--color-canvas (#FAF9F5)',
    usage: 'Primary page background for calm outdoor readability',
  },
  {
    name: 'Forest Green',
    token: '--color-forest-900 (#1B4332)',
    usage: 'Primary buttons, active brand mark, high-contrast headings',
  },
  {
    name: 'Leaf Green',
    token: '--color-leaf-600 (#40916C)',
    usage: 'Subtle accents, hover surfaces, secondary highlights',
  },
  {
    name: 'High-Contrast Ink',
    token: '--color-ink (#141F18)',
    usage: 'Body copy and form labels for daylight legibility',
  },
];

const TOKEN_COLUMNS: readonly TableColumn<TokenSample>[] = [
  {
    key: 'name',
    header: 'Token Name',
    render: (row) => <span className="font-semibold">{row.name}</span>,
  },
  {
    key: 'token',
    header: 'CSS Variable',
    render: (row) => (
      <code className="rounded bg-[var(--color-surface-subtle)] px-1.5 py-0.5 font-mono text-xs">
        {row.token}
      </code>
    ),
  },
  {
    key: 'usage',
    header: 'Purpose',
    render: (row) => (
      <span className="text-[var(--color-ink-muted)]">{row.usage}</span>
    ),
  },
];

export function VisualFoundationShowcase() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sampleText, setSampleText] = useState('');
  const [sampleUnit, setSampleUnit] = useState('acre');

  return (
    <>
      <div id="overview">
        <PageHeader
          breadcrumbs={[
            { label: 'Ctrl_Agri', href: '/' },
            { label: 'Design System' },
            { label: 'Visual Foundation' },
          ]}
          title="Visual Foundation & App Shell"
          description="Light-theme-first UI components, accessible form controls, and responsive navigation built for outdoor readability across phone, tablet, and desktop."
          actions={
            <>
              <Button variant="outline" onClick={() => setDialogOpen(true)}>
                Preview Dialog
              </Button>
              <Button variant="primary" onClick={() => setDialogOpen(true)}>
                Primary Action
              </Button>
            </>
          }
        />
      </div>

      <Alert tone="info" title="Design & Safety Scope">
        This view showcases layout, typography, and accessible UI primitives
        only. Product data, crop calculations, and AI workflows will be added in
        later phases.
      </Alert>

      {/* Buttons, Badges & Form Controls */}
      <div id="patterns" className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Buttons & Status Badges"
            description="Minimum 44px touch height for reliable one-handed use outdoors."
          />
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-4">
            <StatusBadge tone="success">Healthy / Ready</StatusBadge>
            <StatusBadge tone="warning">Needs Review</StatusBadge>
            <StatusBadge tone="error">Action Needed</StatusBadge>
            <StatusBadge tone="info">Demo Placeholder</StatusBadge>
            <StatusBadge tone="neutral">Scheduled</StatusBadge>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Accessible Form Controls"
            description="Explicit labels, helper hints, and clear error feedback."
          />
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => e.preventDefault()}
            noValidate
          >
            <Input
              label="Field Label Example"
              placeholder="e.g., North Plot"
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              hint="Visible helper text stays readable in bright daylight."
            />
            <Select
              label="Measurement Unit Example"
              value={sampleUnit}
              onChange={(e) => setSampleUnit(e.target.value)}
              options={[
                { value: 'acre', label: 'Acre' },
                { value: 'hectare', label: 'Hectare' },
                { value: 'bigha', label: 'Bigha' },
              ]}
            />
            <Input
              label="Validation Error Example"
              defaultValue="Invalid sample"
              error="Clear, high-contrast error message with role=alert."
            />
          </form>
        </Card>
      </div>

      {/* Media Placeholder & Alerts */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader
            title="Agricultural Media Placeholder"
            description="Used when no approved crop imagery is attached yet."
          />
          <div className="mt-4">
            <PlaceholderMedia
              label="Crop Sample Photo Slot"
              aspectLabel="Placeholder — no unapproved stock photos used"
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Alert Patterns"
            description="Calm, high-contrast banners for advisories and notices."
          />
          <div className="mt-4 space-y-3">
            <Alert tone="success" title="Success Alert">
              Action completed and verified.
            </Alert>
            <Alert tone="warning" title="Warning Alert">
              Check conditions before proceeding.
            </Alert>
            <Alert tone="error" title="Error Alert">
              Something needs attention before saving.
            </Alert>
          </div>
        </Card>
      </div>

      {/* Empty, Loading, and Error States */}
      <div id="states" className="space-y-4">
        <h2 className="text-lg font-semibold text-[var(--color-ink)]">
          Empty, Loading &amp; Error States
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <EmptyState
            title="No items yet"
            description="Clear guidance explains what to do next when a list is empty."
            action={<Button variant="secondary">Add First Item</Button>}
          />
          <LoadingState label="Loading field summary..." />
          <ErrorState
            description="Could not reach the server. Your view remains intact."
            onRetry={() => {}}
          />
        </div>
      </div>

      {/* Design Tokens Table */}
      <Card id-anchor="tokens">
        <div id="tokens">
          <CardHeader
            title="Design Tokens Reference"
            description="Table scrolls cleanly inside its own container on narrow phones without causing horizontal page scroll."
          />
          <div className="mt-4">
            <DataTable
              caption="Ctrl_Agri design tokens"
              columns={TOKEN_COLUMNS}
              rows={TOKEN_ROWS}
              getRowKey={(row) => row.name}
            />
          </div>
        </div>
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Accessible Dialog Pattern"
        description="Supports Escape key, backdrop click, and bottom-sheet alignment on mobile."
        footer={
          <>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setDialogOpen(false)}>
              Confirm
            </Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-[var(--color-ink-muted)]">
          Dialogs keep primary actions large and easy to tap on phones while
          centering cleanly on tablet and desktop screens.
        </p>
      </Dialog>
    </>
  );
}
