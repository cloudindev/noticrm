import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { clsx } from 'clsx';
import { ThemeProvider } from '@/components/theme/theme-provider';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  metadataBase: new URL('https://www.noticrm.com'),
  title: 'NotiCRM · El CRM con IA',
  description:
    'El CRM más sencillo con IA: empresas, contactos y oportunidades, presupuestos, facturas y firma electrónica en un solo lugar.',
  applicationName: 'NotiCRM',
  openGraph: {
    type: 'website',
    siteName: 'NotiCRM',
    locale: 'es_ES',
  },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={clsx(
          'min-h-screen bg-background font-sans text-foreground antialiased',
          inter.variable
        )}
      >
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
