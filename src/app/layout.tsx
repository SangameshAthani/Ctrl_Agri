import type { Metadata } from 'next';
import { FirebaseProvider } from '@/components/firebase/FirebaseProvider';
import { RoleProvider } from '@/components/ui/RoleContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ctrl_Agri — Crop Monitoring & Maintenance',
  description:
    'Responsive crop monitoring and maintenance web app for tomato, rice, and cotton.',
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">
        <FirebaseProvider>
          <RoleProvider>{children}</RoleProvider>
        </FirebaseProvider>
      </body>
    </html>
  );
}
