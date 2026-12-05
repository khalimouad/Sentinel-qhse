import type { Metadata } from 'next';
import { Instrument_Sans, Bricolage_Grotesque } from 'next/font/google';
import './frontend.css';
import './workflow-visuals.css';
import './registers.css';
import DemoBanner from '../components/DemoBanner';

const bodyFont = Instrument_Sans({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const headingFont = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });

export const metadata: Metadata = { title: 'Sentinelle — Pilotage intégré', description: 'Plateforme QHSE, risques et conformité pour vos organisations en Afrique et en Europe.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body className={`${bodyFont.variable} ${headingFont.variable}`}><DemoBanner/>{children}</body></html>;
}
