import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { UiProvider } from '@/components/UiProvider';
import { theme, ui } from '@/lib/ui';
import './globals.css';

export const metadata: Metadata = { title: { default: 'BhataHisab', template: '%s | BhataHisab' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#8a1524', width: 'device-width', initialScale: 1 };

export default async function Root({ children }: { children: ReactNode }) {
  const [{ lang }, mode] = await Promise.all([ui(), theme()]);
  return <html lang={lang} data-theme={mode || undefined} suppressHydrationWarning><body><UiProvider lang={lang}>{children}</UiProvider></body></html>;
}
