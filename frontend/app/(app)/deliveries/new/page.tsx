import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { number, type Search } from '@/lib/list';
import { DeliveryForm, type Wait } from '@/components/DeliveryForm';

export const generateMetadata = async () => ({ title: (await ui()).tr('New delivery') });
export default async function NewDelivery({ searchParams }: { searchParams: Search }) {
  const { tr, digits } = await ui();
  const user = await requireUser('deliveries'), office = user.role !== 'employee';
  const sp = await searchParams, saved = number(sp.saved);
  const { rows, smsReady } = await get<{ rows: Wait[]; smsReady: boolean }>('deliveries/pending');
  return (
    <div className="stack form-page"><div className="head"><h1>{tr('New delivery')}</h1><Link className="btn quiet" href="/deliveries">{tr('Deliveries')}</Link></div>
      {saved && <p className="msg ok" role="status">{tr('Delivery {n} saved.', { n: digits(saved) })} <Link href={`/deliveries/${saved}`}>{tr('Open it')}</Link></p>}
      <div className="sheet">{rows.length ? <DeliveryForm key={saved} sales={rows} date={todayDhaka()} pick={Number(number(sp.sale)) || undefined} office={office} sms={office && smsReady} page /> : <div className="empty"><p>{tr('Every sold brick is delivered.')} {tr('A delivery needs a challan with bricks left to deliver.')}</p>{office && user.access.includes('sales') && <Link className="btn" style={{ marginTop: 14 }} href="/sales/new">{tr('New challan')}</Link>}</div>}</div></div>
  );
}
