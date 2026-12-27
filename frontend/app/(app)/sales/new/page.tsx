import { redirect } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, getFormData, getSettings, requireUser } from '@/lib/api';
import Link from 'next/link';
import { number, type Search } from '@/lib/list';
import { SaleForm } from '@/components/SaleForm';

export const generateMetadata = async () => ({ title: (await ui()).tr('New challan') });
export default async function NewSale({ searchParams }: { searchParams: Search }) {
  const { tr } = await ui();
  if ((await requireUser('sales')).role === 'employee') redirect('/sales');
  const saved = number((await searchParams).saved);
  const [options, settings, next] = await Promise.all([getFormData(), getSettings(), get<{ no: string; date: string }>('sales/next')]);
  return <div className="stack"><div className="head"><h1>{tr('New challan')}</h1><Link className="btn quiet" href="/sales">{tr('Challans')}</Link></div>{saved && <p className="msg ok" role="status">{tr('The challan is saved.')} <Link href={`/sales/${saved}`}>{tr('Open it')}</Link></p>}<div className="sheet"><SaleForm key={`${next.no}-${saved}`} options={options} brickTypes={settings.brickTypes} initial={next} /></div></div>;
}
