'use client';
import { useUi } from './UiProvider';
import { useId, useState } from 'react';
import { ActionForm } from './ActionForm';
import { saveEntry } from '@/app/actions';
import { classify } from '@/lib/classify';
import { typed } from '@/lib/format';
import type { FormOptions as Options } from '@/lib/api';
import { PARTY_TYPES, PAY_TYPES, type Kind } from '@/lib/constants';

type FormOptions = Pick<Options, 'categories' | 'parties' | 'openSales'>;
type Initial = { id?: number; date?: string; category?: string; party?: string; particulars?: string; amount?: number; pay_type?: string | null; qty?: number | null; unit?: string | null; sale_id?: number | null; sale_no?: string | null; note?: string | null; account?: string };

/** Type particulars the way they are written in the khata. Category, person and quantity fill themselves until changed by hand. */
export function EntryForm({ kind, options, initial = {}, only, submit }: { kind: Kind; options: FormOptions; initial?: Initial; only?: string[]; submit?: string }) {
  const { tr, num, partyLabel } = useUi();
  return (
    <ActionForm action={saveEntry} submit={submit ?? (kind === 'in' ? tr('Save receipt') : tr('Save expense'))} keep={Boolean(initial.id)}>
      <Fields {...{ kind, options, initial, only }} />
    </ActionForm>
  );
}

function Fields({ kind, options, initial, only }: { kind: Kind; options: FormOptions; initial: Initial; only?: string[] }) {
  const uid = useId();
  const { tr, num, partyLabel } = useUi();
  const cats = options.categories.filter((c) => c.kind === kind && (!only || only.includes(c.id)));
  const few = only && only.length <= 2;
  const [category, setCategory] = useState(initial.category ?? (few ? cats[0]?.id : ''));
  const [party, setParty] = useState(initial.party ?? '');
  const [payType, setPayType] = useState(initial.pay_type ?? '');
  const [qty, setQty] = useState(initial.qty ? String(initial.qty) : '');
  const [unit, setUnit] = useState(initial.unit ?? '');
  const [touched, setTouched] = useState<Record<string, boolean>>(initial.id ? { category: true, party: true, pay: true, qty: true } : { category: Boolean(few), pay: Boolean(initial.pay_type), party: Boolean(initial.party) });
  const [text, setText] = useState(initial.particulars ?? '');
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : '');
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));

  const guess = (t: string, a: string) => {
    if (t.trim().length < 3) return;
    const g = classify(kind, t, typed(a) || null);
    const fallback = g.category === 'other_out' || g.category === 'other_in';
    if (!touched.category) setCategory(!fallback && cats.some((c) => c.id === g.category) ? g.category : '');
    if (!touched.party) {
      // A name that is already in the book is found anywhere in the text
      const known = options.parties.filter((p) => p.name.length > 3 && t.toLowerCase().includes(p.name.toLowerCase())).sort((x, y) => Number(y.type === cats.find((c) => c.id === g.category)?.party_type) - Number(x.type === cats.find((c) => c.id === g.category)?.party_type))[0];
      const label = g.party ? partyLabel(g.party) : known?.label;
      setParty(label && options.parties.some((p) => p.label === label) ? label : '');
    }
    if (!touched.pay) setPayType(g.payType ?? '');
    if (!touched.qty) { setQty(g.qty ? String(g.qty) : ''); setUnit(g.unit ?? ''); }
  };
  const cat = cats.find((c) => c.id === category);
  const isNew = party.trim() && !options.parties.some((p) => p.label.toLowerCase() === party.trim().toLowerCase() || p.label.toLowerCase().startsWith(party.trim().toLowerCase() + ' ('));
  const sales = options.openSales.some((s) => s.id === initial.sale_id) || !initial.sale_id ? options.openSales : [{ id: initial.sale_id, no: initial.sale_no ?? '', customer: initial.party ?? '', due: 0 }, ...options.openSales];

  return (
    <div className="fields">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="account" value={initial.account ?? 'cash'} />
      <label className="wide">{tr('Particulars')}
        <input name="particulars" value={text} maxLength={300} autoComplete="off" placeholder={kind === 'in' ? tr('Owner ( Abul )') : tr('Disel 30 Ltr With Rent')} onChange={(e) => { setText(e.target.value); guess(e.target.value, amount); }} />
      </label>
      <label>{tr('Amount')}
        <input name="amount" required inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => { setAmount(e.target.value); guess(text, e.target.value); }} />
      </label>
      <label>{tr('Category')}
        <select name="category" required value={category} onChange={(e) => { setCategory(e.target.value); touch('category'); }}>
          <option value="" disabled>{tr('Choose')}</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{tr(c.name)}</option>)}
        </select>
      </label>
      {category === 'sale' && sales.length > 0 && (
        <label className="wide">{tr('Payment for challan')}
          <select name="sale_id" defaultValue={initial.sale_id ?? ''}>
            <option value="">{tr('No challan (customer advance)')}</option>
            {sales.map((s) => <option key={s.id} value={s.id}>{s.no}, {s.customer}{s.due ? `, ${tr('due {a}', { a: num(s.due) })}` : ''}</option>)}
          </select>
        </label>
      )}
      <label className={kind === 'in' ? 'wide' : undefined}>{tr('Person')}{' '}<span className="hint">{tr('if any')}</span>
        <input name="party" list={`${uid}p`} value={party} autoComplete="off" maxLength={120} onChange={(e) => { setParty(e.target.value); touch('party'); }} />
        <datalist id={`${uid}p`}>{options.parties.map((p) => <option key={p.label} value={p.label} />)}</datalist>
      </label>
      {kind === 'out' && (
        <label>{tr('Payment type')}
          <select name="pay_type" value={payType} onChange={(e) => { setPayType(e.target.value); touch('pay'); }}>
            <option value="">{tr('Normal')}</option>
            {Object.entries(PAY_TYPES).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}
          </select>
        </label>
      )}
      {isNew && <p className="wide small muted">{tr('“{name}” is new and will be added as: {type}.', { name: party.trim(), type: tr(PARTY_TYPES[cat?.party_type ?? 'other']) })}</p>}
      {kind === 'out' && <>
        <label>{tr('Quantity')}{' '}<span className="hint">{tr('if any')}</span><input name="qty" inputMode="decimal" autoComplete="off" value={qty} onChange={(e) => { setQty(e.target.value); touch('qty'); }} /></label>
        <label>{tr('Unit')}<input name="unit" list={`${uid}u`} value={unit} maxLength={20} onChange={(e) => { setUnit(e.target.value); touch('qty'); }} />
          <datalist id={`${uid}u`}>{['ltr', 'roj', 'ton', 'trip', 'mon', 'roll', 'pcs', 'kg', 'hour'].map((u) => <option key={u} value={u} />)}</datalist></label>
      </>}
      {initial.id && <label className="wide">{tr('Note')}<input name="note" defaultValue={initial.note ?? ''} maxLength={1000} /></label>}
      {initial.id || only ? <label className="wide">{tr('Date')}<input type="date" name="date" required defaultValue={initial.date} /></label> : <input type="hidden" name="date" value={initial.date} />}
    </div>
  );
}
