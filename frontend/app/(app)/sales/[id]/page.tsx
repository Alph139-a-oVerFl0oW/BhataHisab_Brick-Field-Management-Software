import { OFFICE } from '@/lib/constants';
import { ui } from '@/lib/ui';
import { get, getFormData, getSettings, requireUser } from '@/lib/api';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { todayDhaka } from '@/lib/format';
import { SaleForm } from '@/components/SaleForm';
import { EntryForm } from '@/components/EntryForm';
import { PrintButton } from '@/components/Print';
import { Delete } from '@/components/Delete';
import { DeliveryForm, type DeliveryRow } from '@/components/DeliveryForm';
import { deleteDelivery, deleteSale } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Sale') });
type Sale = { id: number; no: string; date: string; customer_id: number; name: string; type: string; phone: string | null; items: { type: string; qty: number; rate: number }[]; transport: number; discount: number; total: number; area: string | null; vehicle: string | null; address: string | null; note: string | null };
export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const { tr, num, tk, day, partyLabel } = await ui();
  const user = await requireUser(OFFICE);
  const id = (await params).id;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const [{ sale: s, payments: pays, deliveries }, options, co] = await Promise.all([get<{ sale: Sale; deliveries: DeliveryRow[]; payments: { id: number; date: string; amount: number; kind: string }[] }>(`sales/${id}`), getFormData(), getSettings()]);
  const paid = pays.reduce((a, p) => a + (p.kind === 'in' ? p.amount : -p.amount), 0), due = Math.round((s.total - paid) * 100) / 100, edit = user.role !== 'employee';
  const gone = (t: string) => deliveries.flatMap((d) => d.items).filter((i) => i.type === t).reduce((a, i) => a + i.qty, 0);
  const left = [...new Set(s.items.map((i) => i.type))].map((t) => ({ type: t, qty: s.items.filter((i) => i.type === t).reduce((a, i) => a + i.qty, 0) - gone(t) })).filter((x) => x.qty > 0);
  return (
    <div className="stack">
      <div className="head"><h1 className="noprint">{tr('Challan')}{' '}{s.no}</h1><div className="row noprint"><Link className="btn quiet" href="/sales">{tr('All sales')}</Link><PrintButton label={tr('Print challan')} /></div></div>
      <div className="sheet">
        <div className="head" style={{ marginBottom: 14 }}><div><h2 style={{ fontSize: 23 }}>{co.company}</h2><p>{[co.address, co.phone].filter(Boolean).join(', ')}</p></div><div className="num"><p className="strong" style={{ color: 'inherit' }}>{tr('Challan')}{' '}{s.no}</p><p>{day(s.date)}</p></div></div>
        <p style={{ marginBottom: 12 }}><Link className="strong" href={`/parties/${s.customer_id}`}>{s.name}</Link>{s.phone && `, ${s.phone}`}{(s.address || s.area) && <><br />{[s.address, s.area].filter(Boolean).join(', ')}</>}{s.vehicle && <><br />{tr('Vehicle')}{' '}{s.vehicle}</>}</p>
        <div className="scroll"><table><thead><tr><th>{tr('Brick')}</th><th className="num">{tr('Quantity')}</th><th className="num">{tr('Rate per 1,000')}</th><th className="num">{tr('Amount')}</th></tr></thead>
          <tbody>{s.items.map((i, k) => <tr key={k}><td>{tr(i.type)}</td><td className="num">{num(i.qty)}</td><td className="num">{num(i.rate)}</td><td className="num">{num((i.qty / 1000) * i.rate)}</td></tr>)}
            {!s.items.length && <tr><td colSpan={4} className="muted">{tr('Brick quantity was not recorded.')}</td></tr>}
            {s.transport > 0 && <tr><td colSpan={3}>{tr('Transport')}</td><td className="num">{num(s.transport)}</td></tr>}{s.discount > 0 && <tr><td colSpan={3}>{tr('Discount')}</td><td className="num">−{num(s.discount)}</td></tr>}</tbody>
          <tfoot><tr><td colSpan={3}>{tr('Total')}</td><td className="num">{num(s.total)}</td></tr><tr><td colSpan={3} style={{ border: 0 }}>{tr('Received')}</td><td className="num" style={{ border: 0 }}>{num(paid)}</td></tr><tr><td colSpan={3}>{due < 0 ? tr('Paid extra') : tr('Due')}</td><td className={`num ${due > 0 ? 'bad' : ''}`}>{tk(Math.abs(due))}</td></tr></tfoot></table></div>
        {s.items.length > 0 && left.length > 0 && <p style={{ marginTop: 10 }}>{tr('Still to deliver')}: {left.map((x) => `${tr(x.type)}: ${num(x.qty)}`).join(', ')}</p>}
        {s.note && <p className="muted" style={{ marginTop: 10 }}>{s.note}</p>}
      </div>
      <div className="two noprint">
        <section className="sheet"><h2>{tr('Payments')}</h2><table><tbody>{pays.map((p) => <tr key={p.id}><td>{edit ? <Link href={`/entries/${p.id}`}>{day(p.date)}</Link> : day(p.date)}</td><td className="num">{p.kind === 'out' ? '−' : ''}{num(p.amount)}</td></tr>)}{!pays.length && <tr><td className="empty">{tr('No payment received yet.')}</td></tr>}</tbody></table></section>
        {edit && due > 0 && <section className="sheet"><h2>{tr('Receive payment')}</h2><EntryForm kind="in" options={options} only={['sale']} submit={tr('Save payment')} initial={{ date: todayDhaka(), category: 'sale', sale_id: s.id, sale_no: s.no, party: partyLabel(s), particulars: `${tr('Due')} ${s.no} ${s.name}`, amount: due }} /></section>}
      </div>
      {s.items.length > 0 && <div className="two noprint">
        <section className="sheet"><h2>{tr('Deliveries')}</h2><table><tbody>{deliveries.map((d) => <tr key={d.id}><td>{day(d.date)}<span className="sub">{[d.vehicle, d.driver, d.note].filter(Boolean).join(', ')}</span></td><td>{d.items.map((i) => `${tr(i.type)}: ${num(i.qty)}`).join(', ')}</td><td className="num"><Delete action={deleteDelivery} id={d.id} what={tr('this delivery')} /></td></tr>)}{!deliveries.length && <tr><td className="empty">{tr('Nothing delivered yet.')}</td></tr>}</tbody></table></section>
        {left.length > 0 && <section className="sheet"><h2>{tr('Add a delivery')}</h2><DeliveryForm sales={[{ id: s.id, no: s.no, customer: s.name, left }]} date={todayDhaka()} /></section>}
      </div>}
      {edit && <details className="sheet noprint" open={!s.items.length}><summary>{tr('Edit this sale')}</summary><SaleForm options={options} brickTypes={co.brickTypes} initial={{ ...s, party: partyLabel(s) }} /><div style={{ marginTop: 16 }}><Delete action={deleteSale} id={s.id} what={`${tr('Challan')} ${s.no}`} label={tr('Delete this sale')} /></div></details>}
    </div>
  );
}
