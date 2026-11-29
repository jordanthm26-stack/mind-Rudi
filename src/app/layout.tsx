import type { Metadata, Viewport } from 'next';
// Polices auto-hébergées (aucun appel à Google à l'exécution : conforme RGPD).
import '@fontsource-variable/inter';
import '@fontsource-variable/montserrat';
import './globals.css';

export const metadata: Metadata = {
  title: { default: "MIND by Rudi's vision", template: '%s · MIND' },
  description: 'Préparation mentale pour les jeunes basketteurs et leur famille.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#02021F',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
