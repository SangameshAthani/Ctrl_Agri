import type { ReactNode } from 'react';

export type AlertTone = 'info' | 'success' | 'warning' | 'error';

interface AlertProps {
  tone?: AlertTone;
  title: string;
  children: ReactNode;
}

const ALERT_STYLES: Record<AlertTone, string> = {
  info: 'border-[var(--color-info-border)] bg-[var(--color-info-bg)] text-[var(--color-info-ink)]',
  success:
    'border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success-ink)]',
  warning:
    'border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning-ink)]',
  error:
    'border-[var(--color-error-border)] bg-[var(--color-error-bg)] text-[var(--color-error-ink)]',
};

export function Alert({ tone = 'info', title, children }: AlertProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-[var(--radius-lg)] border p-4 sm:p-5 ${ALERT_STYLES[tone]}`}
    >
      <p className="text-sm font-bold leading-5">{title}</p>
      <div className="mt-1 text-sm leading-6">{children}</div>
    </div>
  );
}
