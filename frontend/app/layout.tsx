import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { UiProvider } from '@/components/UiProvider';
import { theme, ui } from '@/lib/ui';
import './globals.css';

export const metadata: Metadata = { title: { default: 'BhataHishab', template: '%s | BhataHishab' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#003153' }, { media: '(prefers-color-scheme: dark)', color: '#5a0e19' }], width: 'device-width', initialScale: 1 };

export default async function Root({ children }: { children: ReactNode }) {
  const [{ lang }, mode] = await Promise.all([ui(), theme()]);
  return <html lang={lang} data-theme={mode || undefined} suppressHydrationWarning><body><UiProvider lang={lang}>{children}</UiProvider></body></html>;
}
