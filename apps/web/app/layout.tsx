import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import './frontend.css';
import './workflow-visuals.css';
import './registers.css';
import DemoBanner from '../components/DemoBanner';

const bodyFont = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const headingFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-heading',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Sentinel QHSE — Pilotage intégré',
  description:
    'Plateforme QHSE, risques et conformité pour vos organisations en Afrique et en Europe.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body className={`${bodyFont.variable} ${headingFont.variable}`}>
        <DemoBanner />
        {children}
      </body>
    </html>
  );
}
