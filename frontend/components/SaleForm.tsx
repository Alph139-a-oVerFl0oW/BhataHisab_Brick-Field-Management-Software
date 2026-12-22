'use client';
import { useUi } from './UiProvider';
import { typed } from '@/lib/format';
import { useId, useState } from 'react';
import { ActionForm } from './ActionForm';
import { saveSale } from '@/app/actions';
import type { FormOptions } from '@/lib/api';

type Line = { key: number; type: string; qty: string; rate: string };
export type SaleInitial = { id?: number; no: string; date: string; party?: string; phone?: string | null; items?: { type: string; qty: number; rate: number }[]; transport?: number; discount?: number; total?: number; area?: string | null; vehicle?: string | null; address?: string | null; note?: string | null };

export function SaleForm({ initial, brickTypes, options }: { initial: SaleInitial; brickTypes: string[]; options: FormOptions }) {
  const uid = useId();
  const { tr, num, tk } = useUi();
  const [lines, setLines] = useState<Line[]>(() => (initial.items?.length ? initial.items : [{ type: brickTypes[0] ?? '', qty: 0, rate: 0 }]).map((l, i) => ({ key: i, type: l.type, qty: l.qty ? String(l.qty) : '', rate: l.rate ? String(l.rate) : '' })));
  const [transport, setTransport] = useState(String(initial.transport || '')), [discount, setDiscount] = useState(String(initial.discount || ''));
  const [area, setArea] = useState(initial.area ?? ''), [phone, setPhone] = useState(initial.phone ?? '');
  const n = typed;
  const goods = lines.reduce((s, l) => s + (n(l.qty) / 1000) * n(l.rate), 0);
  const total = Math.round((goods + n(transport) - n(discount)) * 100) / 100;
  const set = (key: number, p: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  return (
    <ActionForm action={saveSale} submit={initial.id ? tr('Save changes') : tr('Save sale')} keep className="stack">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <div className="fields many">
        <label>{tr('Challan no')}<input name="no" required defaultValue={initial.no} maxLength={40} /></label>
        <label>{tr('Date')}<input type="date" name="date" required defaultValue={initial.date} /></label>
        <label>{tr('Customer')}<input name="party" required list={`${uid}c`} defaultValue={initial.party} autoComplete="off" maxLength={120} onChange={(e) => { const p = options.parties.find((x) => x.label === e.target.value); if (p?.phone) setPhone(p.phone); if (p?.place && !area) setArea(p.place); }} />
          <datalist id={`${uid}c`}>{options.parties.filter((p) => p.type === 'customer').map((p) => <option key={p.label} value={p.label} />)}</datalist></label>
        <label>{tr('Phone')}<input name="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} /></label>
        <label>{tr('Area')}<input name="area" list={`${uid}a`} value={area} onChange={(e) => setArea(e.target.value)} autoComplete="off" maxLength={80} />
          <datalist id={`${uid}a`}>{options.areas.map((a) => <option key={a} value={a} />)}</datalist></label>
      </div>
      <div className="scroll">
        <table>
          <thead><tr><th>{tr('Brick')}</th><th>{tr('Quantity (pcs)')}</th><th>{tr('Rate per 1,000')}</th><th className="num">{tr('Amount')}</th><th /></tr></thead>
          <tbody>{lines.map((l) => (
            <tr key={l.key}>
              <td><select name="item_type" aria-label={tr('Brick type')} value={l.type} onChange={(e) => set(l.key, { type: e.target.value })}>{[...new Set([...brickTypes, l.type])].filter(Boolean).map((t) => <option key={t} value={t}>{tr(t)}</option>)}</select></td>
              <td><input name="item_qty" aria-label={tr('Quantity in pieces')} inputMode="numeric" value={l.qty} onChange={(e) => set(l.key, { qty: e.target.value })} /></td>
              <td><input name="item_rate" aria-label={tr('Rate per 1,000 bricks')} inputMode="decimal" value={l.rate} onChange={(e) => set(l.key, { rate: e.target.value })} /></td>
              <td className="num">{num((n(l.qty) / 1000) * n(l.rate))}</td>
              <td>{lines.length > 1 && <button type="button" className="link" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>{tr('Remove')}</button>}</td>
            </tr>))}
          </tbody>
        </table>
      </div>
      <button type="button" className="btn quiet" onClick={() => setLines((ls) => [...ls, { key: Math.max(...ls.map((x) => x.key)) + 1, type: brickTypes[ls.length % brickTypes.length] ?? '', qty: '', rate: '' }])}>{tr('Add another brick type')}</button>
      <div className="fields many">
        <label>{tr('Transport charged')}<input name="transport" inputMode="decimal" value={transport} onChange={(e) => setTransport(e.target.value)} /></label>
        <label>{tr('Discount')}<input name="discount" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} /></label>
        {goods === 0 && <label>{tr('Total')}{' '}<span className="hint">{tr('if rate is not known')}</span><input name="total" inputMode="decimal" defaultValue={initial.total || ''} /></label>}
        {!initial.id && <label>{tr('Paid now')}<input name="paid" inputMode="decimal" /></label>}
        <label>{tr('Vehicle no')}<input name="vehicle" defaultValue={initial.vehicle ?? ''} maxLength={60} /></label>
        <label>{tr('Delivery address')}<input name="address" defaultValue={initial.address ?? ''} maxLength={300} /></label>
        <label>{tr('Note')}<input name="note" defaultValue={initial.note ?? ''} maxLength={1000} /></label>
      </div>
      <label className="check"><input type="checkbox" name="delivered" defaultChecked={!initial.id} />{' '}{initial.id ? tr('All remaining bricks were delivered on this date') : tr('All bricks were delivered today')}</label>
      {goods > 0 && <p className="strong" style={{ fontSize: 21 }}>{tr('Total')} {tk(total)}</p>}
    </ActionForm>
  );
}
