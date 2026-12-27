import { getSeason, requireUser } from '@/lib/api';
import { ui } from '@/lib/ui';
import type { ReactNode } from 'react';
import { Toaster } from '@/components/Window';
import { Nav } from '@/components/Nav';

export default async function AppLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  const user = await requireUser();
  const [{ covered }, { tr }] = await Promise.all([getSeason(), ui()]);
  return <div className="shell"><Nav user={user} /><main className="main">{!covered && user.role === 'ceo' && <p className="notice noprint" style={{ marginBottom: 20 }}>{tr('Today is not inside any season. Add the new season in Settings.')}</p>}{children}</main>{modal}<Toaster /></div>;
}
