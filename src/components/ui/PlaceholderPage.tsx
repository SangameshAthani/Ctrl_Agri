import Link from 'next/link';
import type { ReactNode } from 'react';
import { Alert } from './Alert';
import { Button } from './Button';
import { Card, CardHeader } from './Card';
import { PageHeader, type BreadcrumbItem } from './PageHeader';
import { EmptyState } from './States';
import { StatusBadge } from './StatusBadge';

export interface RouteActionLink {
  label: string;
  href?: string;
  variant?: 'primary' | 'secondary' | 'outline';
  disabledReason?: string;
}

interface PlaceholderPageProps {
  breadcrumbs: readonly BreadcrumbItem[];
  title: string;
  description: string;
  phaseLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  links?: readonly RouteActionLink[];
  demoNote?: string;
  children?: ReactNode;
}

export function PlaceholderPage({
  breadcrumbs,
  title,
  description,
  phaseLabel,
  emptyTitle,
  emptyDescription,
  links = [],
  demoNote,
  children,
}: PlaceholderPageProps) {
  return (
    <>
      <PageHeader
        breadcrumbs={breadcrumbs}
        title={title}
        description={description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="info">Demo-Only Shell</StatusBadge>
            <StatusBadge tone="neutral">{phaseLabel}</StatusBadge>
          </div>
        }
      />

      {demoNote && (
        <Alert tone="info" title="Demo-Only Placeholder">
          {demoNote}
        </Alert>
      )}

      {children}

      <Card>
        <CardHeader
          title="Current Page Status"
          description="Route and navigation are active; live feature data will connect in the scheduled phase."
        />
        <div className="mt-4">
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            action={
              links.length > 0 ? (
                <div className="flex flex-wrap justify-center gap-2.5">
                  {links.map((item) =>
                    item.href ? (
                      <Link key={item.label} href={item.href}>
                        <Button variant={item.variant ?? 'primary'}>
                          {item.label}
                        </Button>
                      </Link>
                    ) : (
                      <div key={item.label} className="flex flex-col items-center gap-1">
                        <Button
                          variant={item.variant ?? 'outline'}
                          disabled
                          title={item.disabledReason}
                        >
                          {item.label}
                        </Button>
                        {item.disabledReason && (
                          <span className="text-xs text-[var(--color-ink-subtle)]">
                            {item.disabledReason}
                          </span>
                        )}
                      </div>
                    ),
                  )}
                </div>
              ) : undefined
            }
          />
        </div>
      </Card>
    </>
  );
}
