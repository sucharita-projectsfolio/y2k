import type { Metadata } from 'next';
import { Archivo, Manrope, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const archivo = Archivo({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-archivo',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'AFTERFLASH — The Y2K Camera Lab',
  description:
    'Transform modern photographs into authentic 2000–2008 digital camera, CCD flash, pocket phone, and early internet photographs directly inside your browser.',
  openGraph: {
    title: 'AFTERFLASH — The Y2K Camera Lab',
    description:
      'Transform modern photographs into authentic 2000–2008 digital camera, CCD flash, pocket phone, and early internet photographs directly inside your browser.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AFTERFLASH — The Y2K Camera Lab',
    description:
      'Transform modern photographs into authentic 2000–2008 digital camera, CCD flash, pocket phone, and early internet photographs directly inside your browser.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${manrope.variable} ${ibmPlexMono.variable}`}
    >
      <body className="bg-[#07080a] text-[#eef1f5] antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
