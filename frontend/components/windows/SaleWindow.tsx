import { redirect } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, getFormData, getSettings, requireUser } from '@/lib/api';
import Link from 'next/link';
import { RouteWindow } from '@/components/Window';
import { number, type Search } from '@/lib/list';
import { SaleForm } from '@/components/SaleForm';

export async function SaleWindow({ searchParams, over }: { searchParams: Search; over?: boolean }) {
  const { tr } = await ui();
  if ((await requireUser('sales')).role === 'employee') redirect('/sales');
  const saved = number((await searchParams).saved);
  const [options, settings, next] = await Promise.all([getFormData(), getSettings(), get<{ no: string; date: string }>('sales/next')]);
  return <RouteWindow title={tr('New challan')} wide over={over} back="/sales">
    {saved && <p className="msg ok" role="status" style={{ marginBottom: 12 }}>{tr('The challan is saved.')} <Link href={`/sales/${saved}`}>{tr('Open it')}</Link></p>}
    <SaleForm key={`${next.no}-${saved}`} options={options} brickTypes={settings.brickTypes} initial={next} /></RouteWindow>;
}
