import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { Delete } from '@/components/Delete';
import { DeliveryForm, type DeliveryRow } from '@/components/DeliveryForm';
import { deleteDelivery } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Deliveries') });
type Wait = { id: number; no: string; date: string; area: string | null; address: string | null; customer: string; phone: string | null; left: { type: string; qty: number }[] };
export default async function Deliveries() {
  const { tr, num, day } = await ui();
  const office = (await requireUser('deliveries')).role !== 'employee';
  const { waiting, rows } = await get<{ waiting: Wait[]; rows: DeliveryRow[] }>('deliveries');
  const list = (x: { type: string; qty: number }[]) => x.map((i) => `${tr(i.type)}: ${num(i.qty)}`).join(', ');
  const no = (id: number, n: string) => (office ? <Link href={`/sales/${id}`}>{n}</Link> : n);
  return (
    <div className="stack"><div className="head"><h1>{tr('Deliveries')}</h1></div>
      <div className={waiting.length ? 'side-form' : ''}><div className="stack">
        <section className="sheet scroll"><h2>{tr('Waiting for delivery')}</h2><table><thead><tr><th>{tr('Challan')}</th><th>{tr('Customer')}</th><th>{tr('Still to deliver')}</th></tr></thead><tbody>{waiting.map((w) => <tr key={w.id}><td>{no(w.id, w.no)}<span className="sub">{day(w.date)}</span></td><td>{w.customer}<span className="sub">{[w.address, w.area, w.phone].filter(Boolean).join(', ')}</span></td><td>{list(w.left)}</td></tr>)}{!waiting.length && <tr><td colSpan={3} className="empty">{tr('Every sold brick is delivered.')}</td></tr>}</tbody></table></section>
        <section className="sheet scroll"><h2>{tr('Delivered')}</h2><table><thead><tr><th>{tr('Date')}</th><th>{tr('Challan')}</th><th>{tr('Bricks')}</th><th>{tr('Vehicle')}</th>{office && <th />}</tr></thead><tbody>{rows.map((d) => <tr key={d.id}><td>{day(d.date)}</td><td>{no(d.sale_id, d.no)}<span className="sub">{[d.customer, d.area].filter(Boolean).join(', ')}</span></td><td>{list(d.items)}</td><td>{d.vehicle}<span className="sub">{[d.driver, d.note].filter(Boolean).join(', ')}</span></td>{office && <td className="num"><Delete action={deleteDelivery} id={d.id} what={tr('this delivery')} /></td>}</tr>)}{!rows.length && <tr><td colSpan={5} className="empty">{tr('Nothing delivered yet.')}</td></tr>}</tbody></table></section>
      </div>{waiting.length > 0 && <section className="sheet"><h2>{tr('Add a delivery')}</h2><DeliveryForm sales={waiting} date={todayDhaka()} /></section>}</div>
    </div>
  );
}
