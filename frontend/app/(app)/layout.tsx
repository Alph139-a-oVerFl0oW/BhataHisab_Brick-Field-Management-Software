import { getSeason, getSettings, requireUser } from '@/lib/api';
import { ui } from '@/lib/ui';
import type { ReactNode } from 'react';
import { Nav } from '@/components/Nav';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const [{ company }, { season, seasons, covered }, { tr }] = await Promise.all([getSettings(), getSeason(), ui()]);
  return <div className="shell"><Nav company={company} user={user} season={season.id} seasons={seasons} /><main className="main">{!covered && user.role === 'ceo' && <p className="notice noprint" style={{ marginBottom: 20 }}>{tr('Today is not inside any season. Add the new season in Settings.')}</p>}{children}</main></div>;
}
