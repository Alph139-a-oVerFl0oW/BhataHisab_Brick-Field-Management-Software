'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { saveDelivery } from '@/app/actions';

type Items = { type: string; qty: number }[];
export type DeliveryRow = { id: number; date: string; vehicle: string | null; driver: string | null; note: string | null; sale_id: number; no: string; area: string | null; address: string | null; customer: string; items: Items };

/** Bricks leaving the field for a challan. The amounts start at what is still left to deliver. */
export function DeliveryForm({ sales, date }: { sales: { id: number; no: string; customer: string; left: Items }[]; date: string }) {
  const { tr } = useUi();
  return <ActionForm action={saveDelivery} submit={tr('Save delivery')}><Fields {...{ sales, date }} /></ActionForm>;
}
function Fields({ sales, date }: { sales: { id: number; no: string; customer: string; left: Items }[]; date: string }) {
  const { tr, num } = useUi();
  const [id, setId] = useState(sales[0].id);
  const sale = sales.find((s) => s.id === id) ?? sales[0];
  return (
    <div className="fields">
      <label className="wide">{tr('Challan')}<select name="sale_id" value={sale.id} onChange={(e) => setId(Number(e.target.value))}>{sales.map((s) => <option key={s.id} value={s.id}>{s.no}, {s.customer}</option>)}</select></label>
      <label className="wide">{tr('Date')}<input type="date" name="date" required defaultValue={date} /></label>
      {sale.left.map((x) => <label key={`${sale.id}${x.type}${x.qty}`} className="wide">{tr(x.type)}{' '}<span className="hint">{tr('{n} left', { n: num(x.qty) })}</span><input type="hidden" name="item_type" value={x.type} /><input name="item_qty" inputMode="numeric" defaultValue={x.qty} /></label>)}
      <label>{tr('Vehicle no')}<input name="vehicle" maxLength={60} /></label><label>{tr('Driver')}<input name="driver" maxLength={120} /></label>
      <label className="wide">{tr('Note')}<input name="note" maxLength={300} /></label>
    </div>
  );
}
