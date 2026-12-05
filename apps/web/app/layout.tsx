import type { Metadata } from 'next';
import { Geist, DM_Sans } from 'next/font/google';
import './globals.css';
import './redesign.css';
import './modern.css';
import './operations.css';
import './interiors.css';
import './workbench.css';
import './registers.css';
import DemoBanner from '../components/DemoBanner';

const inter = Geist({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const manrope = DM_Sans({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });

export const metadata: Metadata = { title: 'Sentinelle — Pilotage intégré', description: 'Plateforme QHSE, risques et conformité pour vos organisations en Afrique et en Europe.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body className={`${inter.variable} ${manrope.variable}`}><DemoBanner/>{children}</body></html>;
}
