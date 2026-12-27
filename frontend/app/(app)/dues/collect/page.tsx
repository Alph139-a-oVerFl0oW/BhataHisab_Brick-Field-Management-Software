import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { number, type Search } from '@/lib/list';
import type { Due } from '@/components/DueList';
import { CollectForm } from '@/components/ReceiptForms';

export const generateMetadata = async () => ({ title: (await ui()).tr('Due collection') });
export default async function Collect({ searchParams }: { searchParams: Search }) {
  const { tr } = await ui();
  if ((await requireUser('dues')).role === 'employee') redirect('/dues');
  const [{ rows, ready }, sp, options] = await Promise.all([get<{ ready: boolean; rows: Due[] }>('dues'), searchParams, getFormData()]);
  return <div className="stack form-page"><div className="head"><h1>{tr('Due collection')}</h1><Link className="btn quiet" href="/dues">{tr('Due khata')}</Link></div>
    <div className="sheet"><CollectForm rows={rows} options={options} pick={Number(number(sp.party)) || undefined} date={todayDhaka()} sms={ready} /></div></div>;
}
