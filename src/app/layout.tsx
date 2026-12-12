import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.OURTUBE_APP_ORIGIN || 'http://localhost:3000'),
  title: 'OurTube — YouTube, with your friends',
  description:
    'See which friends watched a video, send it with a note, and get one video to watch together. A Chrome companion for YouTube.',
  openGraph: {
    title: 'OurTube — YouTube, with your friends',
    description:
      'Friend avatars on YouTube thumbnails, private messages, and one shared Watch Party pick.',
    type: 'website',
    siteName: 'OurTube',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OurTube — YouTube, with your friends',
    description:
      'Friend avatars on YouTube thumbnails, private messages, and one shared Watch Party pick.',
  },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
