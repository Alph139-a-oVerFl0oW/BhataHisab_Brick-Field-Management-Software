'use client';
import { useId, useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { typed } from '@/lib/format';
import { saveDelivery } from '@/app/actions';

type Items = { type: string; qty: number }[];
export type DeliveryRow = { id: number; date: string; vehicle: string | null; driver: string | null; driver_phone: string | null; fare: number | null; note: string | null; sale_id: number; sale_date: string; no: string; area: string | null; address: string | null; customer: string; phone: string | null; at: string | null; items: Items };
export type Wait = { id: number; no: string; date: string; area: string | null; address: string | null; note: string | null; deliver_on: string | null; customer: string; phone: string | null; due: number | null; types: { type: string; qty: number; delivered: number; left: number }[] };
type Props = { sales: Wait[]; date: string; pick?: number; office: boolean; sms: boolean; page?: boolean };

/** Bricks leaving the field for a challan. */
export function DeliveryForm(p: Props) {
  const { tr } = useUi();
  return <ActionForm action={saveDelivery} submit={tr('Save delivery')} clear={p.page} more={[...(p.page ? [{ then: 'new', label: tr('Save, then a new one') }] : []), { then: 'print', label: tr('Save and print') }]}><Fields {...p} /></ActionForm>;
}
function Fields({ sales, date, pick, office, sms, page }: Props) {
  const uid = useId();
  const { tr, num, day } = useUi();
  const label = (s: Wait) => `${s.no}, ${s.customer}`;
  const [text, setText] = useState(() => { const s = sales.find((x) => x.id === pick) ?? (sales.length === 1 ? sales[0] : null); return s ? label(s) : ''; });
  const [qty, setQty] = useState<Record<string, string>>({}), [fare, setFare] = useState('');
  const sale = sales.find((s) => label(s) === text) ?? sales.find((s) => s.no === text.trim());
  const open = sale?.types.filter((t) => t.left > 0) ?? [];
  const after = open.reduce((a, t) => a + Math.max(0, t.left - typed(qty[t.type] ?? '')), 0), going = open.reduce((a, t) => a + typed(qty[t.type] ?? ''), 0);
  return (
    <div className="fields">
      {page && <input type="hidden" name="then" value="list" />}
      <input type="hidden" name="sale_id" value={sale?.id ?? ''} />
      {sales.length > 1 ? <label>{tr('Challan')}<input required list={`${uid}s`} value={text} autoComplete="off" placeholder={tr('Challan no or customer')} onChange={(e) => { setText(e.target.value); setQty({}); }} /><datalist id={`${uid}s`}>{sales.map((s) => <option key={s.id} value={label(s)} />)}</datalist></label> : null}
      <label className={sales.length > 1 ? '' : 'wide'}>{tr('Date')}<input type="date" name="date" required defaultValue={date} /></label>
      {sale ? <>
        {page && <p className="wide muted">{[sale.customer, sale.phone, day(sale.date)].filter(Boolean).join(', ')}{sale.note && <><br />{sale.note}</>}</p>}
        <div className="wide scroll"><table><thead><tr><th>{tr('Brick')}</th><th className="num">{tr('To get')}</th><th>{tr('Now delivered')}</th><th className="num">{tr('Left')}</th></tr></thead>
          <tbody>{open.map((t) => { const l = t.left - typed(qty[t.type] ?? ''); return <tr key={`${sale.id}${t.type}`}><td>{tr(t.type)}</td><td className="num">{num(t.left)}</td><td><span className="qty"><input type="hidden" name="item_type" value={t.type} /><input name="item_qty" inputMode="numeric" autoComplete="off" aria-label={`${tr(t.type)}: ${tr('Now delivered')}`} value={qty[t.type] ?? ''} onChange={(e) => setQty({ ...qty, [t.type]: e.target.value })} /><button type="button" className="btn quiet" onClick={() => setQty({ ...qty, [t.type]: String(t.left) })}>{tr('All')}</button></span></td><td className={`num ${l < 0 ? 'bad strong' : ''}`}>{num(l)}</td></tr>; })}</tbody>
          <tfoot><tr><td colSpan={2}>{tr('Total')}</td><td>{num(going)}</td><td className="num">{num(after)}</td></tr></tfoot></table></div>
        <label className="wide">{tr('Delivery address')}<input name="address" key={sale.id} defaultValue={sale.address ?? ''} maxLength={300} /></label>
        {after > 0 && <label className="wide">{tr('Next delivery date')}{' '}<span className="hint">{tr('for the bricks that are left')}</span><input type="date" name="deliver_on" key={`d${sale.id}`} defaultValue={sale.deliver_on && sale.deliver_on > date ? sale.deliver_on : ''} /></label>}
      </> : text && <p className="wide msg err">{tr('Choose a challan from the list.')}</p>}
      <label>{tr('Driver')}<input name="driver" maxLength={120} /></label><label>{tr('Driver’s phone')}<input name="driver_phone" type="tel" maxLength={30} /></label>
      <label>{tr('Vehicle no')}<input name="vehicle" maxLength={60} /></label>
      {office && <label>{tr('Vehicle fare')}<input name="fare" inputMode="decimal" value={fare} onChange={(e) => setFare(e.target.value)} /></label>}
      {office && typed(fare) > 0 && <label className="check wide"><input type="checkbox" name="fare_paid" />{' '}{tr('The fare was paid from cash (it goes into the cash book)')}</label>}
      <label className="wide">{tr('Note')}<input name="note" maxLength={300} /></label>
      {sms && <label className="check wide"><input type="checkbox" name="sms" />{' '}{tr('Send the customer an SMS')}</label>}
    </div>
  );
}
