'use client';
import { Plus } from 'lucide-react';
import { useUi } from './UiProvider';
import { typed } from '@/lib/format';
import { useState } from 'react';
import { ActionForm } from './ActionForm';
import { Combo } from './Combo';
import { saveSale } from '@/app/actions';
import type { FormOptions } from '@/lib/api';

type Line = { key: number; type: string; qty: string; rate: string };
export type SaleInitial = { id?: number; no: string; date: string; party?: string; phone?: string | null; items?: { type: string; qty: number; rate: number }[]; transport?: number; discount?: number; total?: number; area?: string | null; vehicle?: string | null; address?: string | null; note?: string | null; deliver_on?: string | null };

export function SaleForm({ initial, brickTypes, options }: { initial: SaleInitial; brickTypes: string[]; options: FormOptions }) {
  const { tr, num, tk } = useUi();
  const [lines, setLines] = useState<Line[]>(() => (initial.items?.length ? initial.items : [{ type: brickTypes[0] ?? '', qty: 0, rate: 0 }]).map((l, i) => ({ key: i, type: l.type, qty: l.qty ? String(l.qty) : '', rate: l.rate ? String(l.rate) : '' })));
  const [transport, setTransport] = useState(String(initial.transport || '')), [discount, setDiscount] = useState(String(initial.discount || ''));
  const [area, setArea] = useState(initial.area ?? ''), [phone, setPhone] = useState(initial.phone ?? '');
  const [who, setWho] = useState(initial.party ?? ''), [paid, setPaid] = useState(''), [use, setUse] = useState(true), [all, setAll] = useState(!initial.id);
  const n = typed;
  const goods = lines.reduce((s, l) => s + (n(l.qty) / 1000) * n(l.rate), 0);
  const total = Math.round((goods + n(transport) - n(discount)) * 100) / 100;
  const person = options.parties.find((p) => p.label === who) ?? options.parties.find((p) => p.type === 'customer' && p.name === who.trim());
  const advance = (!initial.id && person && options.advances[person.id]) || 0;
  const due = Math.max(0, Math.round((total - n(paid) - (use ? advance : 0)) * 100) / 100);
  const set = (key: number, p: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  return (
    <ActionForm action={saveSale} submit={initial.id ? tr('Save changes') : tr('Save challan')} keep more={initial.id ? undefined : [{ then: 'new', label: tr('Save, then a new one') }, { then: 'print', label: tr('Save and print') }]}>
      <div className="stack">{initial.id && <input type="hidden" name="id" value={initial.id} />}
      <div className="fields four">
        <label>{tr('Challan no')}<input name="no" required defaultValue={initial.no} maxLength={40} /></label>
        <label>{tr('Date')}<input type="date" name="date" required defaultValue={initial.date} /></label>
        <label className="two-of">{tr('Customer')}<Combo name="party" required value={who} maxLength={120} placeholder={tr('Name or phone')} onChange={(v) => { setWho(v); const p = options.parties.find((x) => x.label === v); if (p?.phone) setPhone(p.phone); if (p?.place && !area) setArea(p.place); }} options={options.parties.filter((p) => p.type === 'customer').map((p) => ({ value: p.label, hint: [p.phone, p.place].filter(Boolean).join(', ') }))} /></label>
        <label>{tr('Phone')}<input name="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} /></label>
        <label>{tr('Area')}<Combo name="area" value={area} onChange={setArea} maxLength={80} options={options.areas.map((a) => ({ value: a }))} /></label>
        <label className="two-of">{tr('Delivery address')}<input name="address" defaultValue={initial.address ?? ''} maxLength={300} /></label>
      </div>
      <div className="panel items"><div className="scroll">
        <table>
          <thead><tr><th>{tr('Brick')}</th><th>{tr('Quantity (pcs)')}</th><th>{tr('Rate per 1,000')}</th><th className="num">{tr('Amount')}</th><th /></tr></thead>
          <tbody>{lines.map((l) => (
            <tr key={l.key}>
              <td><select name="item_type" aria-label={tr('Brick type')} value={l.type} onChange={(e) => set(l.key, { type: e.target.value })}>{[...new Set([...brickTypes, l.type])].filter(Boolean).map((t) => <option key={t} value={t}>{tr(t)}</option>)}</select></td>
              <td><input name="item_qty" aria-label={tr('Quantity in pieces')} placeholder={tr('Quantity (pcs)')} inputMode="numeric" value={l.qty} onChange={(e) => set(l.key, { qty: e.target.value })} /></td>
              <td><input name="item_rate" aria-label={tr('Rate per 1,000 bricks')} placeholder={tr('Rate per 1,000')} inputMode="decimal" value={l.rate} onChange={(e) => set(l.key, { rate: e.target.value })} /></td>
              <td className="num">{num((n(l.qty) / 1000) * n(l.rate))}</td>
              <td>{lines.length > 1 && <button type="button" className="link" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>{tr('Remove')}</button>}</td>
            </tr>))}
          </tbody>
        </table>
      </div>
      <button type="button" className="btn quiet" style={{ marginTop: 8 }} onClick={() => setLines((ls) => [...ls, { key: Math.max(...ls.map((x) => x.key)) + 1, type: brickTypes[ls.length % brickTypes.length] ?? '', qty: '', rate: '' }])}><Plus size={17} aria-hidden />{tr('Add another brick type')}</button></div>
      <div className="fields four">
        <label>{tr('Transport charged')}<input name="transport" inputMode="decimal" value={transport} onChange={(e) => setTransport(e.target.value)} /></label>
        <label>{tr('Discount')}<input name="discount" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} /></label>
        {goods === 0 && <label>{tr('Total')}{' '}<span className="hint">{tr('if rate is not known')}</span><input name="total" inputMode="decimal" defaultValue={initial.total || ''} /></label>}
        {!initial.id && <label>{tr('Paid now')}<input name="paid" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} /></label>}
        <label>{tr('Vehicle no')}<input name="vehicle" defaultValue={initial.vehicle ?? ''} maxLength={60} /></label>
        <label className="wide">{tr('Note')}<input name="note" defaultValue={initial.note ?? ''} maxLength={1000} /></label>
      </div>
      {advance > 0 && <label className="check"><input type="checkbox" name="use_advance" checked={use} onChange={(e) => setUse(e.target.checked)} />{' '}{tr('Use this customer’s advance of {a}', { a: tk(advance) })}</label>}
      <label className="check"><input type="checkbox" name="delivered" checked={all} onChange={(e) => setAll(e.target.checked)} />{' '}{initial.id ? tr('All remaining bricks were delivered on this date') : tr('All bricks were delivered today')}</label>
      <div className="fields many">
        {!all && <label>{tr('Delivery date')}{' '}<span className="hint">{tr('when the bricks should go')}</span><input type="date" name="deliver_on" defaultValue={initial.deliver_on ?? ''} /></label>}
        {!initial.id && due > 0 && total > 0 && <label>{tr('Will pay the due on')}{' '}<span className="hint">{tr('if promised')}</span><input type="date" name="pay_on" /></label>}
      </div>
      {goods > 0 && <div className="result"><span>{tr('Total')} <b>{tk(total)}</b></span>{!initial.id && <span>{tr('Due')} <b className={due > 0 ? 'bad' : ''}>{tk(due)}</b></span>}</div>}
      </div>
    </ActionForm>
  );
}
