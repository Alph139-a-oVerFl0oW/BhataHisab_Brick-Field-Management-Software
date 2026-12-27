'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { same } from './NameBox';
import { latinDigits, typed } from '@/lib/format';
import { saveDelivery } from '@/app/actions';

type Items = { type: string; qty: number }[];
export type DeliveryRow = { id: number; date: string; vehicle: string | null; driver: string | null; driver_phone: string | null; fare: number | null; note: string | null; sale_id: number; sale_date: string; no: string; area: string | null; address: string | null; customer: string; phone: string | null; at: string | null; items: Items };
export type Wait = { id: number; no: string; date: string; area: string | null; address: string | null; note: string | null; deliver_on: string | null; customer: string; phone: string | null; due: number | null; usual_fare?: number; types: { type: string; qty: number; delivered: number; left: number }[] };
type Props = { sales: Wait[]; date: string; pick?: number; office: boolean; sms: boolean; page?: boolean };

/** Bricks leaving the field for a challan. */
export function DeliveryForm(p: Props) {
  const { tr } = useUi();
  return <ActionForm action={saveDelivery} submit={tr('Save delivery')} clear={p.page} more={[...(p.page ? [{ then: 'new', label: tr('Save, then a new one') }] : []), { then: 'print', label: tr('Save and print') }]}><Fields {...p} /></ActionForm>;
}
function Fields({ sales, date, pick, office, sms, page }: Props) {
  const { tr, num, day } = useUi();
  const [text, setText] = useState(sales.find((x) => x.id === pick)?.no ?? ''), [id, setId] = useState(pick ?? (sales.length === 1 ? sales[0].id : undefined));
  const [qty, setQty] = useState<Record<string, string>>({}), [typedFare, setFare] = useState<string | null>(null);
  const hits = sales.filter((s) => s.no.toLowerCase() === latinDigits(text.trim()).toLowerCase());
  const near = hits.length ? hits : sales.filter((s) => same(text, { name: s.customer, phone: s.phone }) || (text.trim().length > 1 && s.customer.toLowerCase().includes(text.trim().toLowerCase())));
  const sale = sales.find((s) => s.id === id) ?? (near.length === 1 ? near[0] : undefined);
  const fare = typedFare ?? (sale?.usual_fare ? String(sale.usual_fare) : '');
  const open = sale?.types.filter((t) => t.left > 0) ?? [];
  const after = open.reduce((a, t) => a + Math.max(0, t.left - typed(qty[t.type] ?? '')), 0), going = open.reduce((a, t) => a + typed(qty[t.type] ?? ''), 0);
  return (
    <div className="fields three">
      {page && <input type="hidden" name="then" value="list" />}
      <input type="hidden" name="sale_id" value={sale?.id ?? ''} />
      {sales.length > 1 && <label className="two-of">{tr('Challan no or customer')}<input required value={text} maxLength={120} autoComplete="off" onChange={(e) => { setText(e.target.value); setId(undefined); setQty({}); }} /></label>}
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={date} /></label>
      {sale ? <>
        {page && <p className="wide muted">{[sale.customer, sale.phone, day(sale.date)].filter(Boolean).join(', ')}{sale.note && <><br />{sale.note}</>}</p>}
        <div className="panel scroll"><table><thead><tr><th>{tr('Brick')}</th><th className="num">{tr('To get')}</th><th>{tr('Now delivered')}</th><th className="num">{tr('Left')}</th></tr></thead>
          <tbody>{open.map((t) => { const l = t.left - typed(qty[t.type] ?? ''); return <tr key={`${sale.id}${t.type}`}><td>{tr(t.type)}</td><td className="num">{num(t.left)}</td><td><span className="qty"><input type="hidden" name="item_type" value={t.type} /><input name="item_qty" inputMode="numeric" autoComplete="off" aria-label={`${tr(t.type)}: ${tr('Now delivered')}`} value={qty[t.type] ?? ''} onChange={(e) => setQty({ ...qty, [t.type]: e.target.value })} /><button type="button" className="btn quiet" onClick={() => setQty({ ...qty, [t.type]: String(t.left) })}>{tr('All')}</button></span></td><td className={`num ${l < 0 ? 'bad strong' : ''}`}>{num(l)}</td></tr>; })}</tbody>
          <tfoot><tr><td colSpan={2}>{tr('Total')}</td><td>{num(going)}</td><td className="num">{num(after)}</td></tr></tfoot></table></div>
        <label className="two-of">{tr('Delivery address')}<input name="address" key={sale.id} defaultValue={sale.address ?? ''} maxLength={300} /></label>
        {after > 0 && <label>{tr('Next delivery date')}<input type="date" name="deliver_on" key={`d${sale.id}`} defaultValue={sale.deliver_on && sale.deliver_on > date ? sale.deliver_on : ''} /></label>}
      </> : near.length > 1 ? <div className="wide which"><span>{tr('Which one?')}</span>{near.slice(0, 8).map((s) => <button type="button" key={s.id} className="link plain" onClick={() => { setText(s.no); setId(s.id); setQty({}); }}>{[`${tr('Challan')} ${s.no}`, s.customer, tr('{n} to deliver', { n: num(s.types.reduce((a, t) => a + Math.max(0, t.left), 0)) })].join(', ')}</button>)}</div> : text.trim().length > 1 && <p className="wide notice">{tr('No challan with bricks left to deliver has this number or name.')}</p>}
      <label>{tr('Driver')}<input name="driver" maxLength={120} /></label><label>{tr('Driver’s phone')}<input name="driver_phone" type="tel" maxLength={30} /></label>
      <label>{tr('Vehicle no')}<input name="vehicle" maxLength={60} /></label>
      {office && <label><span className="labelrow"><span>{tr('Vehicle fare')}</span>{typedFare === null && sale?.usual_fare && <span className="found">{tr('from the fare list')}</span>}</span><input name="fare" inputMode="decimal" value={fare} onChange={(e) => setFare(e.target.value)} /></label>}
      {office && typed(fare) > 0 && <label className="check wide"><input type="checkbox" name="fare_paid" />{' '}{tr('The fare was paid from cash (it goes into the cash book)')}</label>}
      <label className="wide">{tr('Note')}<input name="note" maxLength={300} /></label>
      {sms && <label className="check wide"><input type="checkbox" name="sms" />{' '}{tr('Send the customer an SMS')}</label>}
    </div>
  );
}
