export type WorkspaceRole = 'farmer' | 'expert' | 'admin';

export interface NavLinkItem {
  id: string;
  label: string;
  shortLabel: string;
  href: string;
  mobilePrimary?: boolean;
}

export const FARMER_NAV_ITEMS: readonly NavLinkItem[] = [
  {
    id: 'dashboard',
    label: 'Home',
    shortLabel: 'Home',
    href: '/dashboard',
    mobilePrimary: true,
  },
  {
    id: 'scouting',
    label: 'Check Crop',
    shortLabel: 'Check',
    href: '/scouting',
    mobilePrimary: true,
  },
  {
    id: 'maintenance',
    label: 'My Plan',
    shortLabel: 'My Plan',
    href: '/maintenance-plan',
    mobilePrimary: true,
  },
  {
    id: 'history',
    label: 'History',
    shortLabel: 'History',
    href: '/crop-history',
    mobilePrimary: true,
  },
  {
    id: 'more',
    label: 'More',
    shortLabel: 'More',
    href: '/more',
    mobilePrimary: true,
  },
];

export const SUPPORT_NAV_ITEMS: readonly NavLinkItem[] = [
  {
    id: 'review-queue',
    label: 'Expert Review Queue',
    shortLabel: 'Queue',
    href: '/support/review-queue',
    mobilePrimary: true,
  },
  {
    id: 'schedules',
    label: 'Agronomy Schedules',
    shortLabel: 'Schedules',
    href: '/support/schedules',
    mobilePrimary: true,
  },
  {
    id: 'admin',
    label: 'Admin & Model Status',
    shortLabel: 'Admin',
    href: '/support/admin',
    mobilePrimary: true,
  },
];

export function canAccessSupportWorkspace(role: WorkspaceRole): boolean {
  return role === 'expert' || role === 'admin';
}
