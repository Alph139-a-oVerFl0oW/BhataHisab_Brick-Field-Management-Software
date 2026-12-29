import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { UiProvider } from '@/components/UiProvider';
import { theme, ui } from '@/lib/ui';
import { BAR_COLOR } from '@/lib/ui-core';
import './globals.css';

export const metadata: Metadata = { title: { default: 'BhataHishab', template: '%s | BhataHishab' }, robots: { index: false, follow: false } };
export async function generateViewport(): Promise<Viewport> {
  const mode = await theme();
  return { width: 'device-width', initialScale: 1, themeColor: mode ? BAR_COLOR[mode] : [{ media: '(prefers-color-scheme: light)', color: BAR_COLOR.light }, { media: '(prefers-color-scheme: dark)', color: BAR_COLOR.dark }] };
}

export default async function Root({ children }: { children: ReactNode }) {
  const [{ lang }, mode] = await Promise.all([ui(), theme()]);
  return <html lang={lang} data-theme={mode || undefined} suppressHydrationWarning><body><UiProvider lang={lang}>{children}</UiProvider></body></html>;
}
