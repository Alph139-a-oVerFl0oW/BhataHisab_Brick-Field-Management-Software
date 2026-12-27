'use client';
import { useState } from 'react';
import { MessageCircle, MessageSquareText } from 'lucide-react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { NameBox, type Person } from './NameBox';
import { typed } from '@/lib/format';
import { mobile } from '@/lib/phone';
import { saveLoan, saveLoanPerson, sendLoanSms } from '@/app/actions';

export type LoanPerson = { id: number; name: string; phone: string | null; place: string | null; gave: number; back: number; took: number; repaid: number; net: number; last: string };
export type LoanSms = { ready: boolean; theyOwe: string; weOwe: string };
export type LoanKind = 'loan_given' | 'loan_in' | 'loan_back' | 'loan_out';

/** Money lent, borrowed or repaid. A repayment is always for one person who is already in the list. */
export function LoanForm({ kind, who, people = [], today }: { kind: LoanKind; who?: LoanPerson; people?: Person[]; today: string }) {
  const { tr } = useUi();
  return <ActionForm action={saveLoan} submit={tr('Save')} clear={!who}><LoanFields kind={kind} who={who} people={people} today={today} /></ActionForm>;
}
function LoanFields({ kind, who, people, today }: { kind: LoanKind; who?: LoanPerson; people: Person[]; today: string }) {
  const { tr, tk } = useUi();
  const [name, setName] = useState(''), [amount, setAmount] = useState(''), known = people.find((p) => p.label === name);
  const back = kind === 'loan_back' || kind === 'loan_out', open = who ? (kind === 'loan_back' ? who.gave - who.back : who.took - who.repaid) : 0, left = open - typed(amount);
  return (
    <div className="fields">
      <input type="hidden" name="kind" value={kind} />
      {who ? <input type="hidden" name="party_id" value={who.id} /> : <>
        <NameBox className="wide" title={tr('Name')} people={people} first={['lender']} as="lender" value={name} onChange={setName} required />
        <label>{tr('Phone')}<input name="phone" type="tel" maxLength={30} autoComplete="off" key={`p${known?.id}`} defaultValue={known?.phone ?? ''} placeholder="01XXXXXXXXX" /></label>
        <label>{tr('Address')}<input name="place" maxLength={300} autoComplete="off" key={`a${known?.id}`} defaultValue={known?.place ?? ''} /></label></>}
      <label>{tr('Amount')}<input name="amount" inputMode="decimal" required autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={today} /></label>
      {back && <div className="result"><span>{tr('Still left')}</span><b className={left < 0 ? 'bad' : ''}>{tk(left)}</b></div>}
      <label className="wide">{tr('Note')}{' '}<span className="hint">{tr('if any')}</span><input name="note" maxLength={300} autoComplete="off" /></label>
      <label className="check wide"><input type="checkbox" name="cash" defaultChecked />{tr('Write it in the cash book too')}</label>
      <p className="wide small muted">{tr('Switch this off for an old debt from before this app, so the cash in hand stays right.')}</p>
    </div>
  );
}

export function LoanPersonForm({ who }: { who: LoanPerson }) {
  const { tr } = useUi();
  return <ActionForm action={saveLoanPerson} submit={tr('Save changes')}><div className="fields"><input type="hidden" name="id" value={who.id} />
    <label className="wide">{tr('Phone')}<input name="phone" type="tel" maxLength={30} autoComplete="off" defaultValue={who.phone ?? ''} placeholder="01XXXXXXXXX" /></label>
    <label className="wide">{tr('Address')}<input name="place" maxLength={300} autoComplete="off" defaultValue={who.place ?? ''} /></label></div></ActionForm>;
}

/** The text is ready to send. It goes out by SMS from the app when that is connected, and always from this phone. */
export function LoanMessage({ who, sms }: { who: LoanPerson; sms: LoanSms }) {
  const { tr, num, digits } = useUi();
  const [text, setText] = useState((who.net < 0 ? sms.weOwe : sms.theyOwe).replace('{name}', who.name).replace('{amount}', num(Math.abs(who.net))));
  const to = mobile(who.phone), body = encodeURIComponent(text);
  if (!to) return <><p className="notice" style={{ marginBottom: 14 }}>{tr('First write the mobile number of this person.')}</p><LoanPersonForm who={who} /></>;
  const own = <div className="row sendrow"><a className="btn soft" href={`sms:+${to}?&body=${body}`}><MessageSquareText size={18} aria-hidden />{tr('Send from my phone')}</a><a className="btn soft" href={`https://wa.me/${to}?text=${body}`} target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden />{tr('WhatsApp')}</a></div>;
  const box = <label><span className="labelrow"><span>{tr('Message')}</span><span className="hint">{digits(who.phone ?? '')}</span></span><textarea name="message" required maxLength={500} rows={5} value={text} onChange={(e) => setText(e.target.value)} /></label>;
  return sms.ready ? <ActionForm action={sendLoanSms} submit={tr('Send SMS')}><input type="hidden" name="id" value={who.id} />{box}{own}</ActionForm> : <>{box}{own}</>;
}
