import type { ReactNode } from 'react';
import { Button } from './Button';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius-xl)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 text-center shadow-[var(--shadow-xs)] sm:p-8">
      <div
        aria-hidden="true"
        className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]"
      >
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none">
          <path
            d="M24 38V20"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M24 24c0-7 5-12 13-12-1 8-6 12-13 12Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M24 28c0-6-4-10-11-10 1 7 5 10 11 10Z"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M12 38h24"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <p className="text-lg font-bold text-[var(--color-ink)]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-[var(--color-ink-muted)] sm:text-base">
        {description}
      </p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function LoadingState({
  label = 'Loading section...',
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-border-strong)] border-t-[var(--color-forest-700)]"
        />
        <span className="text-sm font-medium text-[var(--color-ink-muted)]">
          {label}
        </span>
      </div>
      <div className="mt-4 space-y-2.5">
        <div className="h-4 w-3/4 rounded bg-[var(--color-surface-subtle)]" />
        <div className="h-4 w-1/2 rounded bg-[var(--color-surface-subtle)]" />
      </div>
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load this section',
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[var(--radius-lg)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] p-5 text-[var(--color-error-ink)]"
    >
      <p className="text-base font-bold">{title}</p>
      <p className="mt-1 text-sm leading-6">{description}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}
