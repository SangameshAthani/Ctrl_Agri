import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'error' | 'info';

interface StatusBadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
  hideIcon?: boolean;
}

const TONE_STYLES: Record<BadgeTone, string> = {
  neutral:
    'bg-[var(--color-surface-subtle)] text-[var(--color-ink-muted)] border-[var(--color-border)]',
  success:
    'bg-[var(--color-success-bg)] text-[var(--color-success-ink)] border-[var(--color-success-border)]',
  warning:
    'bg-[var(--color-warning-bg)] text-[var(--color-warning-ink)] border-[var(--color-warning-border)]',
  error:
    'bg-[var(--color-error-bg)] text-[var(--color-error-ink)] border-[var(--color-error-border)]',
  info:
    'bg-[var(--color-info-bg)] text-[var(--color-info-ink)] border-[var(--color-info-border)]',
};

function ToneIcon({ tone }: { tone: BadgeTone }) {
  switch (tone) {
    case 'success':
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
        </svg>
      );
    case 'warning':
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 2.5 14 13H2L8 2.5z" />
          <path d="M8 6.5v3" />
          <circle cx="8" cy="11.2" r="0.5" fill="currentColor" />
        </svg>
      );
    case 'error':
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8" cy="8" r="5.5" />
          <path d="M6 6l4 4M10 6l-4 4" />
        </svg>
      );
    case 'info':
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8" cy="8" r="5.5" />
          <path d="M8 7.5v3" />
          <circle cx="8" cy="5.2" r="0.5" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8" cy="8" r="4.5" />
        </svg>
      );
  }
}

export function StatusBadge({
  tone = 'neutral',
  children,
  className = '',
  hideIcon = false,
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-bold leading-4 ${TONE_STYLES[tone]} ${className}`}
    >
      {!hideIcon && <ToneIcon tone={tone} />}
      <span>{children}</span>
    </span>
  );
}

export const Badge = StatusBadge;
