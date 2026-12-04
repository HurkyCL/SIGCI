import type { Metadata, Viewport } from 'next';
import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/600.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'SIGCI: Sistema Integral de Gestión del Comandante del Incidente',
    template: '%s | SIGCI',
  },
  description:
    'Tablero para el Comandante del Incidente en emergencias de larga duración: control de ERA, recursos, factores y bitácora en una sola pantalla.',
};

export const viewport: Viewport = {
  themeColor: '#1b2836',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CL">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
