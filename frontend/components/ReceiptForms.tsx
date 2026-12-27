'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { NameBox, same } from './NameBox';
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
    {r && r.advance > 0 && <div className="notice" style={{ marginBottom: 14 }}><p style={{ marginBottom: 8 }}>{tr('{name} has {a} in advance. It can be set against the due without taking new cash.', { name: r.name, a: tk(r.advance) })}</p><ActionForm action={settleAdvance} submit={tr('Use the advance')} quiet stay><input type="hidden" name="party_id" value={r.id} /></ActionForm></div>}
    <ActionForm action={collectDue} submit={tr('Save collection')} clear more={[{ then: 'print', label: tr('Save and print') }]}><Collect {...p} pick={id} choose={setId} /></ActionForm></>;
}
function Collect({ rows, options, pick, date, sms, choose }: { rows: Due[]; options: FormOptions; pick?: number; date: string; sms: boolean; choose: (id?: number) => void }) {
  const { tr, num, tk, day, partyLabel } = useUi();
  const customers = options.parties.filter((p) => p.type === 'customer');
  const [text, setText] = useState(rows.find((x) => x.id === pick)?.name ?? ''), [id, setId] = useState(pick), [paid, setPaid] = useState('');
  // Written as a name, a phone number or the customer’s number. Whoever owes money is looked at first.
  const hits = (t: string) => { const is = (x: { id: number; name: string; phone: string | null }) => same(t, x) || (/^\d{1,6}$/.test(t.trim()) && String(x.id) === t.trim()), owe = rows.filter(is); return owe.length ? owe : customers.filter(is); };
  const found = hits(text), chosen = id ?? (found.length === 1 ? found[0].id : undefined);
  const r = rows.find((x) => x.id === chosen), other = r ? undefined : customers.find((x) => x.id === chosen);
  // Nothing fits exactly: show customers who owe money and have a similar name, so a due is not missed
  const near = chosen ? [] : found.length > 1 ? found : text.trim().length > 1 ? rows.filter((x) => x.name.toLowerCase().includes(text.trim().toLowerCase())) : [];
  const write = (t: string) => { setText(t); setId(undefined); const h = hits(t); choose(h.length === 1 ? h[0].id : undefined); };
  const left = r ? Math.round((r.due - typed(paid)) * 100) / 100 : 0;
  return (
    <div className="fields">
      <input type="hidden" name="party_id" value={r?.id ?? ''} />{!r && <input type="hidden" name="party" value={other?.label ?? (text.trim() && partyLabel({ name: text.trim(), type: 'customer' }))} />}
      <label className="wide">{tr('Customer')}<input required value={text} maxLength={120} autoComplete="off" onChange={(e) => write(e.target.value)} /></label>
      {near.length > 0 && <div className="wide which"><span>{tr('Which one?')}</span>{near.slice(0, 6).map((x) => { const d = rows.find((y) => y.id === x.id)?.due; return <button type="button" key={x.id} className="link plain" onClick={() => { setText(x.name); setId(x.id); choose(x.id); }}>{[x.name, x.place ?? x.phone, d && tr('due {a}', { a: tk(d) })].filter(Boolean).join(', ')}</button>; })}</div>}
      {r ? <p className="wide muted">{[r.phone, r.place, tr('Unpaid challans: {n}, since {d}', { n: num(r.n), d: day(r.since) })].filter(Boolean).join(', ')}</p> : text.trim() && !near.length && <p className="wide notice">{other ? tr('This customer owes nothing in the app. The money will be kept as an advance.') : tr('This is a new customer who owes nothing in the app. The money will be kept as an advance.')}{' '}{tr('Is it for an old due? Write the previous due first in')} <Link href="/customers">{tr('Customers')}</Link></p>}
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
  const { tr, tk } = useUi();
  const [who, setWho] = useState(''), [phone, setPhone] = useState(''), [sum, setSum] = useState('');
  const person = options.parties.find((p) => p.label === who), has = (person && options.advances[person.id]) || 0;
  return (
    <div className="fields">
      <NameBox title={tr('Customer')} className="wide" required as="customer" people={options.parties.filter((p) => p.type === 'customer')} value={who} onChange={(v) => { setWho(v); const p = options.parties.find((x) => x.label === v); if (p?.phone) setPhone(p.phone); }} />
      <label className="wide">{tr('Phone')}<input name="phone" type="tel" value={phone} maxLength={30} onChange={(e) => setPhone(e.target.value)} /></label>
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={date} /></label>
      <label>{tr('Advance today')}<input name="amount" required inputMode="decimal" autoComplete="off" value={sum} onChange={(e) => setSum(e.target.value)} /></label>
      {has > 0 && <div className="result"><span>{tr('Advance in hand')} <b>{tk(has + typed(sum))}</b></span></div>}
      <label className="wide">{tr('Note')}<input name="note" maxLength={300} /></label>
      {sms && <label className="check wide"><input type="checkbox" name="sms" />{' '}{tr('Send the customer an SMS')}</label>}
    </div>
  );
}
