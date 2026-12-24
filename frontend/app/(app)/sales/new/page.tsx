import { redirect } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, getFormData, getSettings, requireUser } from '@/lib/api';
import { SaleForm } from '@/components/SaleForm';

export const generateMetadata = async () => ({ title: (await ui()).tr('New brick sale') });
export default async function NewSale() {
  const { tr } = await ui();
  if ((await requireUser('sales')).role === 'employee') redirect('/sales');
  const [options, settings, next] = await Promise.all([getFormData(), getSettings(), get<{ no: string; date: string }>('sales/next')]);
  return <div className="stack"><h1>{tr('New brick sale')}</h1><div className="sheet"><SaleForm options={options} brickTypes={settings.brickTypes} initial={next} /></div></div>;
}
