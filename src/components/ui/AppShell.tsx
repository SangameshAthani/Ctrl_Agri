'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ServiceWorkerRegistrar } from '@/components/pwa/PwaSupport';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import {
  canAccessSupportWorkspace,
  FARMER_NAV_ITEMS,
  SUPPORT_NAV_ITEMS,
  type NavLinkItem,
} from '@/lib/navigation';
import { getFarmerStrings, getNavLabel } from '@/lib/i18n/messages';
import { useDemoWorkspace } from '@/lib/storage/useDemoWorkspace';
import { Alert } from './Alert';
import { BrandWordmark } from './BrandWordmark';
import { Button } from './Button';
import { useDemoRole } from './RoleContext';
import { StatusBadge } from './StatusBadge';

export type ShellWorkspace = 'public' | 'farmer' | 'support';

interface AppShellProps {
  workspace?: ShellWorkspace;
  children: ReactNode;
}

function NavIcon({ id }: { id: string }) {
  switch (id) {
    case 'dashboard':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
        </svg>
      );
    case 'farms':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3V7z" />
          <path d="M9 4v13M15 7v13" />
        </svg>
      );
    case 'crop-cycles':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
        </svg>
      );
    case 'scouting':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
      );
    case 'maintenance':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
    case 'history':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case 'notifications':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      );
    case 'more':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="1.5" />
          <circle cx="19" cy="12" r="1.5" />
          <circle cx="5" cy="12" r="1.5" />
        </svg>
      );
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-3.5 3.5-6 8-6s8 2.5 8 6" />
        </svg>
      );
  }
}

function isRouteActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function subscribeOnlineStatus(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine;
}

function AppShellInner({ workspace = 'farmer', children }: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const pathname = usePathname();
  const { role } = useDemoRole();
  const { user: firebaseUser } = useFirebase();
  const demoSnapshot = useDemoWorkspace();
  const preferredLanguage = demoSnapshot.ok
    ? demoSnapshot.data.profile?.preferredLanguage
    : undefined;
  const strings = getFarmerStrings(preferredLanguage);
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    () => true,
  );

  const navItems: readonly NavLinkItem[] =
    workspace === 'support'
      ? SUPPORT_NAV_ITEMS
      : workspace === 'farmer'
        ? FARMER_NAV_ITEMS
        : [];

  const mobileItems = navItems.filter((item) => item.mobilePrimary);
  const supportBlocked =
    workspace === 'support' && !canAccessSupportWorkspace(role);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-[var(--color-forest-900)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3">
            {workspace !== 'public' && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                aria-expanded={!sidebarCollapsed}
                aria-controls="desktop-sidebar"
                aria-label={
                  sidebarCollapsed
                    ? 'Expand navigation sidebar'
                    : 'Collapse navigation sidebar'
                }
                className="hidden min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)] md:inline-flex"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            )}

            <BrandWordmark href={workspace === 'farmer' ? '/dashboard' : '/'} />
          </div>

          {workspace === 'public' ? (
            <nav aria-label="Public navigation" className="flex shrink-0 items-center gap-1 sm:gap-2">
              <Link
                href="/sign-in"
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-[var(--radius-md)] px-2 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)] sm:px-3 sm:text-sm"
              >
                Sign in
              </Link>
              <Link
                href="/create-account"
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-[var(--radius-md)] bg-[var(--color-forest-900)] px-2.5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-forest-800)] sm:px-3.5 sm:text-sm"
              >
                Create account
              </Link>
            </nav>
          ) : (
            <div className="flex items-center gap-2">
              <StatusBadge tone={isOnline ? 'success' : 'warning'}>
                {isOnline ? strings.onlineLabel : strings.offlineLabel}
              </StatusBadge>
              <StatusBadge
                tone={
                  workspace === 'support'
                    ? 'warning'
                    : firebaseUser
                      ? 'success'
                      : 'info'
                }
                className="hidden sm:inline-flex"
              >
                {workspace === 'support'
                  ? 'Support Workspace'
                  : firebaseUser
                    ? firebaseUser.displayName ||
                      firebaseUser.email ||
                      'Signed In'
                    : demoSnapshot.ok && demoSnapshot.data.profile?.name
                      ? demoSnapshot.data.profile.name
                      : 'Guest'}
              </StatusBadge>
              <Link
                href="/sign-in"
                className="hidden min-h-11 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)] md:inline-flex"
              >
                {firebaseUser ? 'Account' : 'Sign In'}
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Shell Body */}
      <div className="mx-auto flex w-full max-w-7xl flex-1">
        {workspace !== 'public' && !supportBlocked && (
          <aside
            id="desktop-sidebar"
            aria-label="Primary navigation"
            className={`hidden shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-[width] duration-200 md:block ${
              sidebarCollapsed ? 'md:w-20' : 'md:w-64'
            }`}
          >
            <nav aria-label="Sidebar sections" className="sticky top-16 p-3">
              <ul className="space-y-1.5">
                {navItems.map((item) => {
                  const active = isRouteActive(pathname, item.href);
                  const displayLabel =
                    workspace === 'farmer'
                      ? getNavLabel(item.id, preferredLanguage, item.label)
                      : item.label;
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        title={sidebarCollapsed ? displayLabel : undefined}
                        aria-current={active ? 'page' : undefined}
                        className={`flex min-h-12 items-center gap-3 rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                          active
                            ? 'border-l-4 border-[var(--color-forest-900)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]'
                            : 'text-[var(--color-ink)] hover:bg-[var(--color-surface-subtle)]'
                        } ${sidebarCollapsed ? 'justify-center' : ''}`}
                      >
                        <NavIcon id={item.id} />
                        {!sidebarCollapsed && <span>{displayLabel}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>
        )}

        <main
          id="main-content"
          className={`min-w-0 flex-1 px-4 py-6 sm:px-6 md:px-8 ${
            workspace === 'public' ? 'pb-12' : 'pb-24 md:pb-10'
          }`}
        >
          <div className="mx-auto max-w-5xl space-y-6">
            {!isOnline && (
              <Alert
                tone="warning"
                title="Offline Mode • ಆಫ್‌ಲೈನ್ ಮೋಡ್"
              >
                <p>
                  You are currently offline. Saved crop schedules, local
                  scouting drafts, and visit queueing continue to work; live
                  weather, AI leaf diagnosis, and cloud sync will resume when
                  internet connectivity returns.
                </p>
                <p className="mt-1 text-xs opacity-90">
                  ನೀವು ಪ್ರಸ್ತುತ ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ. ಉಳಿಸಿದ ಬೆಳೆ ವೇಳಾಪಟ್ಟಿಗಳು ಮತ್ತು ಸ್ಥಳೀಯ ಕರಡುಗಳು ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತವೆ; ಇಂಟರ್ನೆಟ್ ಮರುಸಂಪರ್ಕಗೊಂಡಾಗ ಹವಾಮಾನ ಮತ್ತು ಎಐ ವಿಶ್ಲೇಷಣೆ ಲಭ್ಯವಾಗುತ್ತದೆ.
                </p>
              </Alert>
            )}
            {supportBlocked ? (
              <div className="space-y-4">
                <Alert tone="error" title="Restricted Access (403)">
                  Support, expert review, and admin routes are not exposed to
                  ordinary farmer accounts.
                </Alert>
                <div className="flex flex-wrap gap-3">
                  <Link href="/dashboard">
                    <Button variant="primary">Return to Farmer Dashboard</Button>
                  </Link>
                  <Link href="/sign-in">
                    <Button variant="outline">Sign in as Expert / Admin</Button>
                  </Link>
                </div>
              </div>
            ) : (
              children
            )}
          </div>
        </main>
      </div>

      {/* Public Footer */}
      {workspace === 'public' && (
        <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-sm text-[var(--color-ink-muted)] sm:px-6">
            <p>Ctrl_Agri — Responsive Crop Monitoring &amp; Care</p>
            <div className="flex items-center gap-4">
              <Link href="/privacy" className="hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:underline">
                Terms of Use
              </Link>
            </div>
          </div>
        </footer>
      )}

      {/* One-handed Mobile Bottom Navigation */}
      {workspace !== 'public' && !supportBlocked && mobileItems.length > 0 && (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-md)] md:hidden"
        >
          <ul
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${mobileItems.length}, minmax(0, 1fr))`,
            }}
          >
            {mobileItems.map((item) => {
              const active = isRouteActive(pathname, item.href);
              const displayShortLabel =
                workspace === 'farmer'
                  ? getNavLabel(item.id, preferredLanguage, item.shortLabel)
                  : item.shortLabel;
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 border-t-2 px-1 py-2 text-center text-xs font-semibold ${
                      active
                        ? 'border-[var(--color-forest-900)] bg-[var(--color-leaf-50)] text-[var(--color-forest-900)]'
                        : 'border-transparent text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-subtle)]'
                    }`}
                  >
                    <NavIcon id={item.id} />
                    <span className="truncate max-w-full">{displayShortLabel}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}

export function AppShell(props: AppShellProps) {
  return (
    <>
      <ServiceWorkerRegistrar />
      <Suspense
        fallback={<div className="min-h-screen bg-[var(--color-canvas)]" />}
      >
        <AppShellInner {...props} />
      </Suspense>
    </>
  );
}
