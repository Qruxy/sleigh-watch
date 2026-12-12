import type { Metadata, Viewport } from 'next';
import { Fredoka, Nunito, Patrick_Hand } from 'next/font/google';
import { asset } from '@/lib/asset';
import './globals.css';

const display = Fredoka({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-display', display: 'swap' });
const body = Nunito({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const hand = Patrick_Hand({ subsets: ['latin'], weight: '400', variable: '--font-hand', display: 'swap' });

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:4430';
const title = 'Sleigh Watch: track Santa and write him a letter';
const description =
  "Follow Santa's sleigh across a real globe on Christmas Eve, find out when he reaches your town, write him a letter and get a reply, and meet Rudolph and the team. Free, private, made for families.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title,
  description,
  openGraph: {
    title: 'Sleigh Watch',
    description,
    type: 'website',
    images: [{ url: asset('/img/v7/share.jpg'), width: 1200, height: 630, alt: 'Santa and Pip the snowy owl welcome you to the lantern-lit village at Sleigh Watch' }],
  },
  twitter: { card: 'summary_large_image', title: 'Sleigh Watch', description, images: [asset('/img/v7/share.jpg')] },
  icons: { icon: asset('/img/v7/icon-64.png'), apple: asset('/img/v7/icon-180.png') },
};

export const viewport: Viewport = { themeColor: '#060B16', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${hand.variable}`}>
      <body className="bg-background font-sans text-foreground antialiased">{children}</body>
    </html>
  );
}
