import type { Metadata } from 'next';
import { Inter, Manrope } from 'next/font/google';
import './globals.css';
import './redesign.css';
import './modern.css';
import './operations.css';
import './interiors.css';
import DemoBanner from '../components/DemoBanner';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });

export const metadata: Metadata = { title: 'Sentinelle — Pilotage intégré', description: 'Plateforme QHSE, risques et conformité pour vos organisations en Afrique et en Europe.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body className={`${inter.variable} ${manrope.variable}`}><DemoBanner/>{children}</body></html>;
}
