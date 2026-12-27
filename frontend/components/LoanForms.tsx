'use client';
import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, MessageCircle, MessageSquareText } from 'lucide-react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { NameBox, type Person } from './NameBox';
import { typed } from '@/lib/format';
import { mobile } from '@/lib/phone';
import { saveLoan, saveLoanPerson, sendLoanSms } from '@/app/actions';

export type LoanPerson = { id: number; name: string; phone: string | null; place: string | null; gave: number; back: number; took: number; repaid: number; net: number; last: string; return_on: string | null };
export type LoanSms = { ready: boolean } & Record<'theyOwe' | 'weOwe' | 'gave' | 'took' | 'back' | 'repaid', string>;
export type LoanKind = 'loan_given' | 'loan_in' | 'loan_back' | 'loan_out';
export type LoanRow = { id: number; date: string; kind: 'in' | 'out'; account: string; category: LoanKind; particulars: string; amount: number; return_on: string | null; witness1: string | null; witness2: string | null; by: string | null };
const TEXT = { loan_given: 'gave', loan_in: 'took', loan_back: 'back', loan_out: 'repaid' } as const;

type Props = { who?: LoanPerson; row?: LoanRow; kind?: LoanKind; people?: Person[]; today: string; sms: LoanSms };
/** Money given or taken, a repayment, or a correction. A repayment is for one person who is already in the list. */
export function LoanForm(p: Props) {
  const { tr } = useUi();
  return <ActionForm action={saveLoan} submit={p.row ? tr('Save changes') : tr('Save')} clear={!p.row}><LoanFields {...p} /></ActionForm>;
}
function LoanFields({ who, row, kind: first = 'loan_given', people = [], today, sms }: Props) {
  const { tr, tk, num } = useUi();
  const [kind, setKind] = useState<LoanKind>(row?.category ?? first), [name, setName] = useState(''), [amount, setAmount] = useState(row ? String(row.amount) : '');
  const known = people.find((p) => p.label === name), [typedPhone, setPhone] = useState<string | null>(null), phone = who?.phone ?? typedPhone ?? known?.phone ?? '';
  const [send, setSend] = useState(true), [own, setOwn] = useState<string | null>(null);
  const back = kind === 'loan_back' || kind === 'loan_out', before = row?.amount ?? 0;
  const open = who && back ? (kind === 'loan_back' ? who.gave - who.back : who.took - who.repaid) + before : 0, left = Math.round((open - typed(amount)) * 100) / 100;
  // The name without the kind of person that may stand behind it
  const text = own ?? sms[TEXT[kind]].replace('{name}', who?.name ?? name.replace(/ \([^()]*\)$/, '')).replace('{amount}', num(typed(amount)));
  const to = mobile(phone), body = encodeURIComponent(text);
  const side = (k: LoanKind, label: string, Icon: typeof ArrowUpRight) => <button type="button" className={k} aria-pressed={kind === k} onClick={() => setKind(k)}><Icon size={18} aria-hidden />{label}</button>;
  return (
    <div className="fields">
      <input type="hidden" name="kind" value={kind} />{row && <input type="hidden" name="id" value={row.id} />}{who && !row && <input type="hidden" name="party_id" value={who.id} />}
      {!row && !back && <div className="wide"><span className="flabel" id="side">{tr('Kind of entry')}</span><div className="sides" role="group" aria-labelledby="side">{side('loan_given', tr('I gave money'), ArrowUpRight)}{side('loan_in', tr('I took money'), ArrowDownLeft)}</div></div>}
      {!who && <>
        <NameBox className="wide" title={tr('Name of the person')} people={people} first={['lender']} as="lender" value={name} onChange={setName} required />
        <label>{tr('Phone')}<input name="phone" type="tel" maxLength={30} autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" /></label>
        <label>{tr('Address')}<input name="place" maxLength={300} autoComplete="off" key={`a${known?.id}`} defaultValue={known?.place ?? ''} /></label></>}
      <label className={back ? '' : 'wide'}>{tr('Amount')}<input name="amount" inputMode="decimal" required autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={row?.date ?? today} /></label>
      {back ? <div className="result"><span>{tr('Still left')}</span><b className={left < 0 ? 'bad' : ''}>{tk(left)}</b></div> : <>
        <label>{tr('Repayment date')}<input type="date" name="return_on" defaultValue={row?.return_on ?? ''} /></label>
        <label>{tr('Witness 1')}<input name="witness1" maxLength={120} autoComplete="off" defaultValue={row?.witness1 ?? ''} placeholder={tr('Name of the witness')} /></label>
        <label>{tr('Witness 2')}<input name="witness2" maxLength={120} autoComplete="off" defaultValue={row?.witness2 ?? ''} placeholder={tr('Name of the witness')} /></label></>}
      <label className="wide">{back ? tr('Note') : tr('Reason')}<textarea name="note" maxLength={300} rows={2} defaultValue={row?.particulars ?? ''} placeholder={back ? '' : tr('What the money is for')} /></label>
      <label className="check wide"><input type="checkbox" name="cash" defaultChecked={row ? row.account === 'cash' : true} />{tr('Write it in the cash book too')}</label>
      <p className="wide small muted">{tr('Switch this off for an old debt from before this app, so the cash in hand stays right.')}</p>
      {!row && <div className="wide smsbox">
        {sms.ready ? <label className="check"><input type="checkbox" name="sms" checked={send} onChange={(e) => setSend(e.target.checked)} />{tr('Send an SMS when saving')}</label> : <b>{tr('Message to this person')}</b>}
        {(send || !sms.ready) && <textarea name="message" maxLength={500} rows={3} aria-label={tr('Message')} value={text} onChange={(e) => setOwn(e.target.value)} />}
        {!sms.ready && (to ? <SendLinks to={to} body={body} /> : <p className="small muted">{tr('Write a mobile number to send this message from your phone.')}</p>)}
      </div>}
    </div>
  );
}

function SendLinks({ to, body }: { to: string; body: string }) {
  const { tr } = useUi();
  return <div className="row sendrow"><a className="btn soft" href={`sms:+${to}?&body=${body}`}><MessageSquareText size={18} aria-hidden />{tr('Send from my phone')}</a><a className="btn soft" href={`https://wa.me/${to}?text=${body}`} target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden />{tr('WhatsApp')}</a></div>;
}

export function LoanPersonForm({ who }: { who: LoanPerson }) {
  const { tr } = useUi();
  return <ActionForm action={saveLoanPerson} submit={tr('Save changes')}><div className="fields"><input type="hidden" name="id" value={who.id} />
    <label className="wide">{tr('Phone')}<input name="phone" type="tel" maxLength={30} autoComplete="off" defaultValue={who.phone ?? ''} placeholder="01XXXXXXXXX" /></label>
    <label className="wide">{tr('Address')}<input name="place" maxLength={300} autoComplete="off" defaultValue={who.place ?? ''} /></label></div></ActionForm>;
}

const reminder = (p: LoanPerson, sms: LoanSms, num: (n: number) => string) => (p.net < 0 ? sms.weOwe : sms.theyOwe).replace('{name}', p.name).replace('{amount}', num(Math.abs(p.net)));

/** The text is ready to send. It goes out by SMS from the app when that is connected, and always from this phone. */
export function LoanMessage({ who, sms }: { who: LoanPerson; sms: LoanSms }) {
  const { tr, num, digits } = useUi();
  const [text, setText] = useState(reminder(who, sms, num)), to = mobile(who.phone);
  if (!to) return <><p className="notice" style={{ marginBottom: 14 }}>{tr('First write the mobile number of this person.')}</p><LoanPersonForm who={who} /></>;
  const links = <SendLinks to={to} body={encodeURIComponent(text)} />;
  const box = <label><span className="labelrow"><span>{tr('Message')}</span><span className="hint">{digits(who.phone ?? '')}</span></span><textarea name="message" required maxLength={500} rows={5} value={text} onChange={(e) => setText(e.target.value)} /></label>;
  return sms.ready ? <ActionForm action={sendLoanSms} submit={tr('Send SMS')}><input type="hidden" name="id" value={who.id} />{box}{links}</ActionForm> : <>{box}{links}</>;
}

/** A reminder to several people. */
export function LoanMessages({ people, sms }: { people: LoanPerson[]; sms: LoanSms }) {
  const { tr, num, tk } = useUi();
  const can = people.filter((p) => mobile(p.phone)), without = people.length - can.length;
  if (!can.length) return <p className="notice">{tr('Nobody in this list has a mobile number yet. Open a person and write it.')}</p>;
  const about = (p: LoanPerson) => <span><b>{p.name}</b><small>{p.net < 0 ? tr('you owe') : tr('you will get')} {tk(Math.abs(p.net))}</small></span>;
  const rest = without > 0 && <p className="small muted" style={{ marginTop: 10 }}>{tr('Without a mobile number: {n}', { n: num(without) })}</p>;
  return sms.ready ? <ActionForm action={sendLoanSms} submit={tr('Send SMS')}><ul className="smslist">{can.map((p) => <li key={p.id}><label><input type="checkbox" className="tickbox flat" name="item_id" value={p.id} defaultChecked={p.net > 0} />{about(p)}</label></li>)}</ul>{rest}</ActionForm>
    : <><ul className="smslist">{can.map((p) => <li key={p.id}>{about(p)}<SendLinks to={mobile(p.phone)!} body={encodeURIComponent(reminder(p, sms, num))} /></li>)}</ul>{rest}</>;
}
