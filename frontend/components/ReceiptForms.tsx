'use client';
import { useId, useState } from 'react';
import Link from 'next/link';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { typed } from '@/lib/format';
import { collectDue, saveDeposit, settleAdvance } from '@/app/actions';
import type { Due } from './DueList';
import type { FormOptions } from '@/lib/api';

/** Money from a customer for old challans. The oldest challans are paid first. */
export function CollectForm(p: { rows: Due[]; options: FormOptions; pick?: number; date: string; sms: boolean }) {
  const { tr, tk } = useUi();
  const [id, setId] = useState(p.pick);
  const r = p.rows.find((x) => x.id === id);
  return <>
    {r && r.advance > 0 && <div className="notice" style={{ marginBottom: 14 }}><p style={{ marginBottom: 8 }}>{tr('{name} has {a} in advance. It can be set against the due without taking new cash.', { name: r.name, a: tk(r.advance) })}</p><ActionForm action={settleAdvance} submit={tr('Use the advance')} quiet><input type="hidden" name="party_id" value={r.id} /></ActionForm></div>}
    <ActionForm action={collectDue} submit={tr('Save collection')} clear more={[{ then: 'print', label: tr('Save and print') }]}><Collect {...p} pick={id} choose={setId} /></ActionForm></>;
}
function Collect({ rows, options, pick, date, sms, choose }: { rows: Due[]; options: FormOptions; pick?: number; date: string; sms: boolean; choose: (id?: number) => void }) {
  const uid = useId();
  const { tr, num, tk, day } = useUi();
  const label = (r: { id: number; name: string; phone: string | null }) => `${r.id}. ${r.name}${r.phone ? `, ${r.phone}` : ''}`;
  const [text, setText] = useState(() => { const r = rows.find((x) => x.id === pick); return r ? label(r) : ''; }), [paid, setPaid] = useState('');
  const r = rows.find((x) => label(x) === text) ?? rows.find((x) => String(x.id) === text.trim());
  // Everyone else can be chosen too. A name that is not in the book is added as a new customer.
  const others = options.parties.filter((p) => p.type === 'customer' && !rows.some((x) => x.id === p.id));
  const other = r ? undefined : others.find((x) => label(x) === text) ?? others.find((x) => String(x.id) === text.trim() || x.name === text.trim());
  const left = r ? Math.round((r.due - typed(paid)) * 100) / 100 : 0;
  return (
    <div className="fields">
      <input type="hidden" name="party_id" value={r?.id ?? ''} />{!r && <input type="hidden" name="party" value={other?.label ?? text} />}
      <label className="wide">{tr('Customer')}<input required list={`${uid}c`} value={text} autoComplete="off" placeholder={tr('Customer no, name or phone')} onChange={(e) => { const v = e.target.value; setText(v); choose((rows.find((x) => label(x) === v) ?? rows.find((x) => String(x.id) === v.trim()))?.id); }} /><datalist id={`${uid}c`}>{[...rows, ...others].map((x) => <option key={x.id} value={label(x)} />)}</datalist></label>
      {r ? <p className="wide muted">{[r.place, tr('Unpaid challans: {n}, since {d}', { n: num(r.n), d: day(r.since) })].filter(Boolean).join(', ')}</p> : text.trim() && <p className="wide notice">{other ? tr('This customer owes nothing in the app. The money will be kept as an advance.') : tr('This is a new customer who owes nothing in the app. The money will be kept as an advance.')}{' '}{tr('Is it for an old due? Write the old due first:')} <Link href="/sales/new">{tr('New challan')}</Link></p>}
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={date} /></label>
      <label>{tr('Deposit')}<input name="amount" required inputMode="decimal" autoComplete="off" value={paid} onChange={(e) => setPaid(e.target.value)} /></label>
      <div className="result"><span>{tr('Total due')} <b>{tk(r?.due ?? 0)}</b></span>{r ? <span>{left < 0 ? tr('Kept as advance') : tr('New due')} <b className={left > 0 ? 'bad' : 'good'}>{tk(Math.abs(left))}</b></span> : <span>{tr('Kept as advance')} <b className="good">{tk(typed(paid))}</b></span>}</div>
      {r && left > 0 && <label className="wide">{tr('Will pay the rest on')}{' '}<span className="hint">{tr('if promised')}</span><input type="date" name="pay_on" key={r.id} defaultValue={r.pay_on && r.pay_on > date ? r.pay_on : ''} /></label>}
      <label className="wide">{tr('Note')}<input name="note" maxLength={300} /></label>
      {sms && <label className="check wide"><input type="checkbox" name="sms" />{' '}{tr('Send the customer an SMS')}</label>}
    </div>
  );
}

/** Money taken before a challan is written. */
export function DepositForm({ options, date, sms }: { options: FormOptions; date: string; sms: boolean }) {
  const { tr } = useUi();
  return <ActionForm action={saveDeposit} submit={tr('Save deposit')} clear more={[{ then: 'print', label: tr('Save and print') }]}><Deposit {...{ options, date, sms }} /></ActionForm>;
}
function Deposit({ options, date, sms }: { options: FormOptions; date: string; sms: boolean }) {
  const uid = useId();
  const { tr, tk } = useUi();
  const [who, setWho] = useState(''), [phone, setPhone] = useState(''), [sum, setSum] = useState('');
  const person = options.parties.find((p) => p.label === who) ?? options.parties.find((p) => p.type === 'customer' && p.name === who.trim()), has = (person && options.advances[person.id]) || 0;
  return (
    <div className="fields">
      <label className="wide">{tr('Customer')}<input name="party" required list={`${uid}c`} value={who} autoComplete="off" maxLength={120} onChange={(e) => { setWho(e.target.value); const p = options.parties.find((x) => x.label === e.target.value); if (p) setPhone(p.phone ?? ''); }} /><datalist id={`${uid}c`}>{options.parties.filter((p) => p.type === 'customer').map((p) => <option key={p.id} value={p.label} />)}</datalist></label>
      {who.trim() && !person && <p className="wide small muted">{tr('A new customer will be added.')}</p>}
      <label className="wide">{tr('Phone')}<input name="phone" type="tel" value={phone} maxLength={30} onChange={(e) => setPhone(e.target.value)} /></label>
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={date} /></label>
      <label>{tr('Advance today')}<input name="amount" required inputMode="decimal" autoComplete="off" value={sum} onChange={(e) => setSum(e.target.value)} /></label>
      {has > 0 && <div className="result"><span>{tr('Advance in hand')} <b>{tk(has + typed(sum))}</b></span></div>}
      <label className="wide">{tr('Note')}<input name="note" maxLength={300} /></label>
      {sms && <label className="check wide"><input type="checkbox" name="sms" />{' '}{tr('Send the customer an SMS')}</label>}
    </div>
  );
}
