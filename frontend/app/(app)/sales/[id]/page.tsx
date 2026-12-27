import { HandCoins, Truck } from 'lucide-react';
import { Popup } from '@/components/Window';
import { ui } from '@/lib/ui';
import { get, getFormData, getSettings, requireUser } from '@/lib/api';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { todayDhaka } from '@/lib/format';
import { SaleForm } from '@/components/SaleForm';
import { EntryForm } from '@/components/EntryForm';
import { AutoPrint, PrintButton } from '@/components/Print';
import { Delete } from '@/components/Delete';
import { DeliveryForm, type DeliveryRow, type Wait } from '@/components/DeliveryForm';
import type { Search } from '@/lib/list';
import { deleteDelivery, deleteSale } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Sale') });
type Sale = { id: number; no: string; date: string; customer_id: number; name: string; type: string; phone: string | null; items: { type: string; qty: number; rate: number }[]; transport: number; discount: number; total: number; area: string | null; vehicle: string | null; address: string | null; note: string | null; deliver_on: string | null };
export default async function SalePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { tr, num, tk, day, partyLabel } = await ui();
  const user = await requireUser('sales');
  const id = (await params).id;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const [{ sale: s, payments: pays, deliveries }, options, co, sp] = await Promise.all([get<{ sale: Sale; deliveries: DeliveryRow[]; payments: { id: number; date: string; amount: number; kind: string; receipt: string | null }[] }>(`sales/${id}`), getFormData(), getSettings(), searchParams]);
  const paid = pays.reduce((a, p) => a + (p.kind === 'in' ? p.amount : -p.amount), 0), due = Math.round((s.total - paid) * 100) / 100, edit = user.role !== 'employee';
  const gone = (t: string) => deliveries.flatMap((d) => d.items).filter((i) => i.type === t).reduce((a, i) => a + i.qty, 0);
  const left = [...new Set(s.items.map((i) => i.type))].map((t) => ({ type: t, qty: s.items.filter((i) => i.type === t).reduce((a, i) => a + i.qty, 0) - gone(t) })).filter((x) => x.qty > 0);
  const wait: Wait | null = left.length ? { id: s.id, no: s.no, date: s.date, area: s.area, address: s.address, note: s.note, deliver_on: s.deliver_on, customer: s.name, phone: s.phone, due, types: left.map((x) => ({ type: x.type, qty: x.qty, delivered: 0, left: x.qty })) } : null;
  return (
    <div className="stack">{sp.print === '1' && <AutoPrint />}
      <div className="head"><h1 className="noprint">{tr('Challan')}{' '}{s.no}</h1><div className="row noprint"><Link className="btn quiet" href="/sales">{tr('Challans')}</Link><PrintButton label={tr('Print challan')} />{edit && <Popup label={tr('Edit')} title={tr('Edit this sale')} look="btn quiet" wide><SaleForm options={options} brickTypes={co.brickTypes} initial={{ ...s, party: partyLabel(s) }} /></Popup>}{wait && user.access.includes('deliveries') && <Popup label={tr('Add a delivery')} look="btn soft" wide icon={<Truck size={18} aria-hidden />}><DeliveryForm sales={[wait]} date={todayDhaka()} office={edit} sms={false} /></Popup>}{edit && due > 0 && <Popup label={tr('Receive payment')} icon={<HandCoins size={18} aria-hidden />}><EntryForm kind="in" options={options} only={['sale']} submit={tr('Save payment')} initial={{ date: todayDhaka(), category: 'sale', sale_id: s.id, sale_no: s.no, party: partyLabel(s), particulars: `${tr('Due')} ${s.no} ${s.name}`, amount: due }} /></Popup>}{edit && <Delete action={deleteSale} id={s.id} what={`${tr('Challan')} ${s.no}`} label={tr('Delete this sale')} />}</div></div>
      <div className="sheet">
        <div className="head" style={{ marginBottom: 14 }}><div><h2 style={{ fontSize: 23 }}>{co.company}</h2><p>{[co.address, co.phone].filter(Boolean).join(', ')}</p></div><div className="num"><p className="strong" style={{ color: 'inherit' }}>{tr('Challan')}{' '}{s.no}</p><p>{day(s.date)}</p></div></div>
        <p style={{ marginBottom: 12 }}><Link className="strong" href={`/parties/${s.customer_id}`}>{s.name}</Link>{s.phone && `, ${s.phone}`}{(s.address || s.area) && <><br />{[s.address, s.area].filter(Boolean).join(', ')}</>}{s.vehicle && <><br />{tr('Vehicle')}{' '}{s.vehicle}</>}</p>
        <div className="scroll"><table><thead><tr><th>{tr('Brick')}</th><th className="num">{tr('Quantity')}</th><th className="num">{tr('Rate per 1,000')}</th><th className="num">{tr('Amount')}</th></tr></thead>
          <tbody>{s.items.map((i, k) => <tr key={k}><td>{tr(i.type)}</td><td className="num">{num(i.qty)}</td><td className="num">{num(i.rate)}</td><td className="num">{num((i.qty / 1000) * i.rate)}</td></tr>)}
            {!s.items.length && <tr><td colSpan={4} className="muted">{tr('Brick quantity was not recorded.')}</td></tr>}
            {s.transport > 0 && <tr><td colSpan={3}>{tr('Transport')}</td><td className="num">{num(s.transport)}</td></tr>}{s.discount > 0 && <tr><td colSpan={3}>{tr('Discount')}</td><td className="num">−{num(s.discount)}</td></tr>}</tbody>
          <tfoot><tr><td colSpan={3}>{tr('Total')}</td><td className="num">{num(s.total)}</td></tr><tr><td colSpan={3} style={{ border: 0 }}>{tr('Received')}</td><td className="num" style={{ border: 0 }}>{num(paid)}</td></tr><tr><td colSpan={3}>{due < 0 ? tr('Paid extra') : tr('Due')}</td><td className={`num ${due > 0 ? 'bad' : ''}`}>{tk(Math.abs(due))}</td></tr></tfoot></table></div>
        {s.items.length > 0 && left.length > 0 && <p style={{ marginTop: 10 }}>{tr('Still to deliver')}: {left.map((x) => `${tr(x.type)}: ${num(x.qty)}`).join(', ')}{s.deliver_on && `, ${tr('on {d}', { d: day(s.deliver_on) })}`}</p>}
        {s.note && <p className="muted" style={{ marginTop: 10 }}>{tr(s.note)}</p>}
      </div>
      <div className="two noprint">
        <section className="sheet"><h2>{tr('Payments')}</h2><table><tbody>{pays.map((p) => <tr key={p.id}><td>{edit ? <Link href={`/entries/${p.id}`}>{day(p.date)}</Link> : day(p.date)}{p.receipt && <span className="sub">{p.receipt === 'advance' ? tr('from the customer’s advance') : tr('with a due collection')}</span>}</td><td className="num">{p.kind === 'out' ? '−' : ''}{num(p.amount)}</td></tr>)}{!pays.length && <tr><td className="empty">{tr('No payment received yet.')}</td></tr>}</tbody></table></section>
        {s.items.length > 0 && <section className="sheet"><h2>{tr('Deliveries')}</h2><table><tbody>{deliveries.map((d) => <tr key={d.id}><td>{user.access.includes('deliveries') ? <Link href={`/deliveries/${d.id}`}>{day(d.date)}</Link> : day(d.date)}<span className="sub">{[d.vehicle, d.driver, d.note].filter(Boolean).join(', ')}</span></td><td>{d.items.map((i) => `${tr(i.type)}: ${num(i.qty)}`).join(', ')}</td><td className="num">{edit && <Delete action={deleteDelivery} id={d.id} what={tr('this delivery')} />}</td></tr>)}{!deliveries.length && <tr><td className="empty">{tr('Nothing delivered yet.')}</td></tr>}</tbody></table></section>}
      </div>
    </div>
  );
}
