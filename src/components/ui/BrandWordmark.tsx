import Link from 'next/link';

interface BrandWordmarkProps {
  href?: string;
  compact?: boolean;
  subtitle?: string;
}

export function BrandWordmark({
  href = '/',
  compact = false,
  subtitle = 'Crop Monitoring & Care',
}: BrandWordmarkProps) {
  const content = (
    <span className="inline-flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-forest-900)] text-sm font-bold tracking-tight text-white shadow-[var(--shadow-xs)]"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-lg font-bold tracking-tight text-[var(--color-ink)]">
          Ctrl
          <span className="font-semibold text-[var(--color-forest-700)]">
            _Agri
          </span>
        </span>
        {!compact && (
          <span className="mt-0.5 hidden text-xs font-medium text-[var(--color-ink-subtle)] sm:block">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );

  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-forest-700)]"
      aria-label="Ctrl_Agri home"
    >
      {content}
    </Link>
  );
}
