import { RouteWindow } from '@/components/Window';
import { redirect } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { number, type Search } from '@/lib/list';
import type { Due } from '@/components/DueList';
import { CollectForm } from '@/components/ReceiptForms';

export async function CollectWindow({ searchParams, over }: { searchParams: Search; over?: boolean }) {
  const { tr } = await ui();
  if ((await requireUser('dues')).role === 'employee') redirect('/dues');
  const [{ rows, ready }, sp, options] = await Promise.all([get<{ ready: boolean; rows: Due[] }>('dues'), searchParams, getFormData()]);
  return <RouteWindow title={tr('Due collection')} over={over} back="/dues"><CollectForm rows={rows} options={options} pick={Number(number(sp.party)) || undefined} date={todayDhaka()} sms={ready} /></RouteWindow>;
}
