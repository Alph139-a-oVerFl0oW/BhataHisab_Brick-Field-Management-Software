import { Mark, Wordmark } from '@/components/Logo';
import { Prefs } from '@/components/Prefs';
import { ui } from '@/lib/ui';
import type { ReactNode } from 'react';
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const { tr } = await ui();
  return <div className="auth"><div className="cover"><Mark size={96} /><p><Wordmark /></p><span>{tr('Cash, bricks, people and dues in one book')}</span></div><main><div>{children}<Prefs /></div></main></div>;
}
