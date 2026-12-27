import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, getSettings, requireUser } from '@/lib/api';
import type { Search } from '@/lib/list';
import { AutoPrint, PrintButton } from '@/components/Print';
import type { DeliveryRow } from '@/components/DeliveryForm';

export const generateMetadata = async () => ({ title: (await ui()).tr('Delivery slip') });
export default async function Slip({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { tr, digits, num, tk, day } = await ui();
  const office = (await requireUser('deliveries')).role !== 'employee';
  const id = (await params).id;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const [{ delivery: d, mobile, message }, co, sp] = await Promise.all([get<{ delivery: DeliveryRow & { left: Record<string, number> }; mobile: string | null; message: string }>(`deliveries/${id}`), getSettings(), searchParams]);
  const left = Object.entries(d.left);
  return (
    <div className="stack slip">{sp.print === '1' && <AutoPrint />}
      <div className="head noprint"><h1>{tr('Delivery')} {digits(d.id)}</h1><div className="row"><Link className="btn quiet" href={`/deliveries?from=${d.date}`}>{tr('Deliveries')}</Link>{office && mobile && <a className="btn quiet" href={`sms:+${mobile}?body=${encodeURIComponent(message)}`}>{tr('Text from this phone')}</a>}<PrintButton label={tr('Print slip')} /></div></div>
      <div className="sheet stack">
        <div className="head"><div><h2 style={{ fontSize: 23 }}>{co.company}</h2><p>{[co.address, co.phone].filter(Boolean).join(', ')}</p></div><div className="num"><p className="strong" style={{ color: 'inherit' }}>{tr('Delivery')} {digits(d.id)}</p><p>{day(d.date)}</p></div></div>
        <dl><dt>{tr('Challan')}</dt><dd>{d.no}, {day(d.sale_date)}</dd><dt>{tr('Customer')}</dt><dd>{[d.customer, d.phone].filter(Boolean).join(', ')}</dd>{(d.address || d.area) && <><dt>{tr('Delivery address')}</dt><dd>{[d.address, d.area].filter(Boolean).join(', ')}</dd></>}{(d.vehicle || d.driver) && <><dt>{tr('Vehicle & driver')}</dt><dd>{[d.vehicle, d.driver, d.driver_phone].filter(Boolean).join(', ')}</dd></>}{d.fare ? <><dt>{tr('Vehicle fare')}</dt><dd>{tk(d.fare)}</dd></> : null}{d.note && <><dt>{tr('Note')}</dt><dd>{d.note}</dd></>}</dl>
        <table><thead><tr><th>{tr('Brick')}</th><th className="num">{tr('Delivered (pcs)')}</th></tr></thead><tbody>{d.items.map((i) => <tr key={i.type}><td>{tr(i.type)}</td><td className="num">{num(i.qty)}</td></tr>)}</tbody><tfoot><tr><td>{tr('Total')}</td><td className="num">{num(d.items.reduce((a, i) => a + i.qty, 0))}</td></tr></tfoot></table>
        <p>{left.length ? <>{tr('Still to deliver')}: {left.map(([t, n]) => `${tr(t)}: ${num(n)}`).join(', ')}</> : tr('Every brick of this challan is delivered.')}</p>
        <div className="signs"><span>{tr('Driver’s signature')}</span><span>{tr('Received by')}</span></div>
      </div></div>
  );
}
