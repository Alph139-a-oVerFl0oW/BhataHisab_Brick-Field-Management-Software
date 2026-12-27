import Link from 'next/link';
import { RouteWindow } from '@/components/Window';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { number, type Search } from '@/lib/list';
import { DeliveryForm, type Wait } from '@/components/DeliveryForm';

export async function DeliveryWindow({ searchParams, over }: { searchParams: Search; over?: boolean }) {
  const { tr, digits } = await ui();
  const user = await requireUser('deliveries'), office = user.role !== 'employee';
  const sp = await searchParams, saved = number(sp.saved);
  const { rows, smsReady } = await get<{ rows: Wait[]; smsReady: boolean }>('deliveries/pending');
  return (
    <RouteWindow title={tr('New delivery')} wide over={over} back="/deliveries">
      {saved && <p className="msg ok" role="status" style={{ marginBottom: 12 }}>{tr('Delivery {n} saved.', { n: digits(saved) })} <Link href={`/deliveries/${saved}`}>{tr('Open it')}</Link></p>}
      {rows.length ? <DeliveryForm key={saved} sales={rows} date={todayDhaka()} pick={Number(number(sp.sale)) || undefined} office={office} sms={office && smsReady} page />
        : <div className="empty"><p>{tr('Every sold brick is delivered.')} {tr('A delivery needs a challan with bricks left to deliver.')}</p>{office && user.access.includes('sales') && <Link className="btn" style={{ marginTop: 14 }} href="/sales/new">{tr('New challan')}</Link>}</div>}</RouteWindow>
  );
}
