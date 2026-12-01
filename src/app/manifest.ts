import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Ctrl_Agri — Crop Monitoring & Maintenance',
    short_name: 'Ctrl_Agri',
    description:
      'Responsive crop monitoring, weekly scouting, and care schedules for tomato, rice, and cotton.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#faf9f5',
    theme_color: '#1b4332',
    icons: [
      {
        src: '/icons/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
