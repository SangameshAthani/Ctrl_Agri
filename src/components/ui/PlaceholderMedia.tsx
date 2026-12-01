export function PlaceholderMedia({
  label,
  aspectLabel = 'Approved field photo placeholder',
}: {
  label: string;
  aspectLabel?: string;
}) {
  return (
    <div
      role="img"
      aria-label={`${label} — ${aspectLabel}`}
      className="flex aspect-video w-full flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)] p-4 text-center"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-8 w-8 text-[var(--color-forest-700)]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="8.5" cy="10.5" r="1.5" />
        <path d="m21 15-4.5-4.5L9 18" />
      </svg>
      <p className="mt-2 text-sm font-semibold text-[var(--color-ink)]">
        {label}
      </p>
      <p className="mt-0.5 text-xs text-[var(--color-ink-subtle)]">
        {aspectLabel}
      </p>
    </div>
  );
}
