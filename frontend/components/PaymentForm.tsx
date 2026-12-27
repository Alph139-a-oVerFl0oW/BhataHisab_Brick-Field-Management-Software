'use client';
import { useState, type ReactNode } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { Combo } from './Combo';
import { DocumentInput } from './DocumentInput';
import { typed } from '@/lib/format';
import { savePayment } from '@/app/actions';
import { BILL_CATEGORY, PAY_TYPES } from '@/lib/constants';
import type { FormOptions } from '@/lib/api';

const UNITS = ['pcs', 'ton', 'trip', 'mon', 'roll', 'ltr', 'kg', 'roj', 'month', 'year', 'feet'];
export type PayInitial = { entry_id?: number | null; bill_id?: number | null; date: string; party?: string; category?: string; text?: string; pay_type?: string | null; qty?: number | null; unit?: string | null; rate?: number | null; gross?: number | null; deduction?: number | null; payment?: number | null };

/** What a person's work came to, what was cut from it, and what was paid. */
export function PaymentForm({ options, initial, balances, docs }: { options: FormOptions; initial: PayInitial; balances: Record<string, number>; docs?: ReactNode }) {
  const { tr } = useUi();
  const old = Boolean(initial.entry_id || initial.bill_id);
  return <ActionForm action={savePayment} submit={old ? tr('Save changes') : tr('Save this payment')} keep={old} clear={!old}><Fields {...{ options, initial, balances, old }} />{docs && <div style={{ marginTop: 14 }}>{docs}</div>}</ActionForm>;
}
function Fields({ options, initial, balances, old }: { options: FormOptions; initial: PayInitial; balances: Record<string, number>; old: boolean }) {
  const { tr, tk } = useUi();
  const s = (v?: number | null) => (v ? String(v) : '');
  const [who, setWho] = useState(initial.party ?? ''), [cat, setCat] = useState(initial.category ?? ''), [unit, setUnit] = useState(initial.unit ?? '');
  const [qty, setQty] = useState(s(initial.qty)), [rate, setRate] = useState(s(initial.rate)), [bill, setBill] = useState(s(initial.gross)), [own, setOwn] = useState(Boolean(initial.gross)), [cut, setCut] = useState(s(initial.deduction)), [pay, setPay] = useState(s(initial.payment));
  const person = options.parties.find((p) => p.label === who);
  const thousand = unit === 'pcs' && ['majee', 'load', 'unload'].includes(cat);
  const calc = Math.round((typed(qty) * typed(rate) * 100) / (thousand ? 1000 : 1)) / 100, shown = own ? bill : s(calc);
  const net = typed(shown) - typed(cut), rest = Math.round((net - typed(pay)) * 100) / 100, before = person ? balances[person.id] ?? 0 : 0;
  const choose = (v: string) => {
    setWho(v);
    const p = options.parties.find((x) => x.label === v), c = p && BILL_CATEGORY[p.type];
    if (c && !old) { setCat(c); if (['majee', 'load', 'unload'].includes(c)) setUnit('pcs'); }
  };
  return (
    <div className="fields three">
      <input type="hidden" name="entry_id" value={initial.entry_id ?? ''} /><input type="hidden" name="bill_id" value={initial.bill_id ?? ''} />
      <label className="wide">{tr('Ledger')}{' '}<span className="hint">{tr('who is paid')}</span><Combo name="party" required value={who} maxLength={120} onChange={choose} placeholder={tr('Name or phone')} options={options.parties.filter((p) => p.type !== 'customer').map((p) => ({ value: p.label, hint: [p.phone, p.place].filter(Boolean).join(', ') }))} /></label>
      {person && !old && Math.abs(before) >= 0.01 && <p className="wide muted">{before > 0 ? tr('Before this, you owe {a}.', { a: tk(before) }) : tr('Before this, {a} is paid ahead.', { a: tk(-before) })}</p>}
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={initial.date} /></label>
      <label>{tr('Category')}<select name="category" required value={cat} onChange={(e) => setCat(e.target.value)}><option value="" disabled>{tr('Choose')}</option>{options.categories.filter((c) => c.kind === 'out' && !c.id.startsWith('adjust')).map((c) => <option key={c.id} value={c.id}>{tr(c.name)}</option>)}</select></label>
      {net > 0 ? <label>{tr('Payment type')}<input value={tr('Bill payment')} disabled readOnly /></label> : <label>{tr('Payment type')}<select name="pay_type" defaultValue={initial.pay_type ?? 'advance'}><option value="">{tr('Normal')}</option>{Object.entries(PAY_TYPES).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label>}
      <label className="wide">{tr('Details')}<input name="text" maxLength={300} defaultValue={initial.text} placeholder={tr('1 No mail, weekly bill')} /></label>
      <label>{tr('Quantity')}<input name="qty" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
      <label>{tr('Unit')}<select name="unit" value={unit} onChange={(e) => setUnit(e.target.value)}><option value="">{tr('None')}</option>{[...new Set([...UNITS, unit])].filter(Boolean).map((u) => <option key={u} value={u}>{tr(u)}</option>)}</select></label>
      <label>{thousand ? tr('Rate per 1,000') : tr('Rate')}<input name="rate" inputMode="decimal" value={rate} onChange={(e) => { setRate(e.target.value); setOwn(false); }} /></label>
      <label>{tr('Total bill')}<input name="gross" placeholder={tr('if there is a bill')} inputMode="decimal" value={shown} onChange={(e) => { setOwn(e.target.value !== ''); setBill(e.target.value); }} /></label>
      <label>{tr('Deduction')}<input name="deduction" inputMode="decimal" value={cut} onChange={(e) => setCut(e.target.value)} /></label>
      <label>{tr('Paid from cash')}<input name="payment" inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} /></label>
      <div className="result"><span>{tr('Bill after deduction')} <b>{tk(net)}</b></span><span>{net <= 0 ? <>{tr('Payment')} <b>{tk(typed(pay))}</b></> : rest === 0 ? <b className="good">{tr('Paid in full')}</b> : <>{rest < 0 ? tr('Paid more by') : tr('Paid less by')} <b className={rest > 0 ? 'bad' : ''}>{tk(Math.abs(rest))}</b></>}</span></div>
      <DocumentInput />
    </div>
  );
}
