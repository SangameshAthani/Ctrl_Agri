'use client';

import { PREFERRED_LANGUAGES } from '@/lib/schemas/onboarding';
import { getFarmerStrings } from '@/lib/i18n/messages';
import { saveDemoState } from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';

export function LanguageSelector({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  const snapshot = useDemoWorkspace();
  const state = snapshot.ok ? snapshot.data : null;
  const currentLang = state?.profile?.preferredLanguage ?? 'en';
  const strings = getFarmerStrings(currentLang);

  if (!state?.profile) {
    return null;
  }

  function handleLanguageChange(nextLang: string) {
    if (!state || !state.profile) return;
    const res = saveDemoState({
      ...state,
      profile: {
        ...state.profile,
        preferredLanguage: nextLang,
      },
    });
    if (res.ok) {
      notifyDemoStoreChanged();
    }
  }

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <label
        htmlFor={compact ? 'header-lang-select' : 'home-lang-select'}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-ink)]"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5 shrink-0 text-[var(--color-forest-900)]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
        <span className={compact ? 'sr-only sm:not-sr-only' : ''}>
          {strings.languageLabel}
        </span>
      </label>
      <select
        id={compact ? 'header-lang-select' : 'home-lang-select'}
        aria-label={strings.languageLabel}
        value={currentLang}
        onChange={(e) => handleLanguageChange(e.target.value)}
        className="min-h-12 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] shadow-[var(--shadow-xs)]"
      >
        {PREFERRED_LANGUAGES.map((lang) => (
          <option key={lang.value} value={lang.value}>
            {lang.label}
          </option>
        ))}
      </select>
    </div>
  );
}
