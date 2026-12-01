import { AppShell } from '@/components/ui/AppShell';
import { PlaceholderPage } from '@/components/ui/PlaceholderPage';

export default function NotificationsPage() {
  return (
    <AppShell workspace="farmer">
      <PlaceholderPage
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Notifications' },
        ]}
        title="Notifications & Reminders"
        description="Weekly scouting reminders, weather advisories, and expert review updates."
        phaseLabel="Demo Shell"
        demoNote="Weather advisories will use a server-side proxy with clearly labelled demo fallback when unconfigured."
        emptyTitle="No notifications right now"
        emptyDescription="Upcoming scouting reminders and weather alerts will appear here."
        links={[
          { label: 'Maintenance Plan', href: '/maintenance-plan', variant: 'primary' },
          { label: 'Profile & Settings', href: '/profile', variant: 'outline' },
        ]}
      />
    </AppShell>
  );
}
