'use client';
import { useUi } from './UiProvider';
import { typed } from '@/lib/format';
import { useState } from 'react';
import { ActionForm } from './ActionForm';
import { Combo } from './Combo';
import { saveBill } from '@/app/actions';
import type { FormOptions } from '@/lib/api';

const UNITS = ['pcs', 'ton', 'trip', 'mon', 'roll', 'ltr', 'kg', 'roj', 'month', 'year', 'feet'];

/** A purchase, or work done by a person: what is owed to them, separate from what was paid. */
export function BillForm({ options, date, category, party, purchase }: { options: FormOptions; date: string; category: string; party?: string; purchase?: boolean }) {
  const { tr } = useUi();
  return <ActionForm action={saveBill} submit={purchase ? tr('Save purchase') : tr('Save bill')}><Fields {...{ options, date, category, party, purchase }} /></ActionForm>;
}
function Fields({ options, date, category, party, purchase }: { options: FormOptions; date: string; category: string; party?: string; purchase?: boolean }) {
  const { tr } = useUi();
  const [cat, setCat] = useState(category);
  const [qty, setQty] = useState(''), [rate, setRate] = useState(''), [unit, setUnit] = useState(category === 'coal' ? 'ton' : purchase ? 'trip' : ['majee', 'load', 'unload'].includes(category) ? 'pcs' : '');
  const [amount, setAmount] = useState(''), [own, setOwn] = useState(false);
  const n = typed;
  const perThousand = unit === 'pcs' && ['majee', 'load', 'unload'].includes(cat);
  const calc = Math.round(n(qty) * n(rate) / (perThousand ? 1000 : 1) * 100) / 100;
  const shown = own ? amount : calc ? String(calc) : '';
  return (
    <div className="fields">
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={date} /></label>
      <label>{tr('Category')}
        <select name="category" value={cat} onChange={(e) => setCat(e.target.value)}>{options.categories.filter((c) => c.kind === 'out' && !c.id.startsWith('loan') && !c.id.startsWith('adjust')).map((c) => <option key={c.id} value={c.id}>{tr(c.name)}</option>)}</select>
      </label>
      {party ? <input type="hidden" name="party" value={party} /> : (
        <label className="wide">{tr('Supplier')}
          <Combo name="party" required placeholder={tr('Name or phone')} options={options.parties.map((p) => ({ value: p.label, hint: [p.phone, p.place].filter(Boolean).join(', ') }))} /></label>
      )}
      <label className="wide">{tr('Details')}<input name="description" maxLength={300} placeholder={purchase ? tr('Coal, 1 gharee') : cat === 'land' ? tr('Khazna 2026') : tr('1 No mail, weekly bill')} /></label>
      <label>{tr('Quantity')}<input name="qty" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
      <label>{tr('Unit')}<select name="unit" value={unit} onChange={(e) => setUnit(e.target.value)}><option value="">{tr('None')}</option>{UNITS.map((u) => <option key={u} value={u}>{tr(u)}</option>)}</select></label>
      <label>{perThousand ? tr('Rate per 1,000') : tr('Rate')}<input name="rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
      <label>{tr('Total bill')}<input name="amount" required inputMode="decimal" value={shown} onChange={(e) => { setOwn(e.target.value !== ''); setAmount(e.target.value); }} /></label>
      {purchase && <>
        <label>{tr('Vehicle rent')}<input name="transport" inputMode="decimal" /></label>
        <label>{tr('Market')}<input name="market" maxLength={300} /></label>
        <label className="check wide"><input type="checkbox" name="transport_paid" />{' '}{tr('Vehicle rent paid from cash today')}</label>
      </>}
      <label className="wide">{tr('Paid now from cash')}{' '}<span className="hint">{tr('leave empty if not paid')}</span><input name="paid" inputMode="decimal" /></label>
    </div>
  );
}
