import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-forest-900)] text-white border border-[var(--color-forest-900)] hover:bg-[var(--color-forest-800)] active:bg-[var(--color-forest-900)]',
  secondary:
    'bg-[var(--color-leaf-50)] text-[var(--color-forest-900)] border border-[var(--color-leaf-100)] hover:bg-[var(--color-leaf-100)]',
  outline:
    'bg-[var(--color-surface)] text-[var(--color-ink)] border border-[var(--color-border-strong)] hover:bg-[var(--color-surface-subtle)]',
  ghost:
    'bg-transparent text-[var(--color-ink)] border border-transparent hover:bg-[var(--color-surface-subtle)]',
  danger:
    'bg-[var(--color-error-ink)] text-white border border-[var(--color-error-ink)] hover:opacity-95',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-12 px-4 py-2.5 text-sm sm:text-base',
  lg: 'min-h-14 px-6 py-3.5 text-base',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  type = 'button',
  className = '',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-md)] font-bold transition-all duration-150 shadow-[var(--shadow-xs)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
