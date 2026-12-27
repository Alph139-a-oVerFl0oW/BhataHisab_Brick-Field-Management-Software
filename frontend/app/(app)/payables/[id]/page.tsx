import { ArrowDownLeft, ArrowLeft, ArrowUpRight, CalendarDays, CreditCard, MessageSquareText, Plus, User } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { callLink } from '@/lib/phone';
import { Popup } from '@/components/Window';
import { Avatar } from '@/components/Avatar';
import { Cards } from '@/components/Cards';
import { PrintButton } from '@/components/Print';
import { Delete } from '@/components/Delete';
import { LoanForm, LoanMessage, LoanPersonForm, type LoanKind, type LoanPerson, type LoanRow, type LoanSms } from '@/components/LoanForms';
import { deleteLoan } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Payables & receivables') });
export default async function Person({ params }: { params: Promise<{ id: string }> }) {
  const { tr, num, tk, day, digits } = await ui();
  const edit = (await requireUser('loans')).role !== 'employee', id = (await params).id, today = todayDhaka();
  if (!/^\d{1,10}$/.test(id)) notFound();
  const { person: p, rows, sms } = await get<{ person: LoanPerson; rows: LoanRow[]; sms: LoanSms }>(`loans/${id}`);
  const isNew = (r: LoanRow) => r.category === 'loan_given' || r.category === 'loan_in', given = rows.filter(isNew), last = given.at(-1);
  const repay = (kind: LoanKind, label: string) => <Popup label={label} title={tr('Repayment')} sub={p.name} icon={<CreditCard size={18} aria-hidden />}><LoanForm kind={kind} who={p} today={today} sms={sms} /></Popup>;
  // Above zero they owe you, below zero you owe them
  let run = 0;
  const lines = rows.map((e) => ({ e, run: (run = Math.round((run + (e.kind === 'out' ? e.amount : -e.amount)) * 100) / 100) })).reverse();
  const cell = (label: string, value: React.ReactNode, wide?: boolean) => <div className={wide ? 'full' : ''}><dt>{label}</dt><dd>{value || '-'}</dd></div>;
  const money = (total: number, back: number, mine: boolean) => { const part = total > 0 ? Math.min(100, Math.round((back / total) * 100)) : 100, left = total - back; return <div className="moneypart">
    <dl className="cells">{cell(mine ? tr('You gave') : tr('You took'), tk(total))}{cell(mine ? tr('Came back') : tr('You repaid'), tk(back))}</dl>
    <div className={`leftbox ${left <= 0 ? 'done' : mine ? 'get' : 'pay'}`}><small>{left <= 0 ? tr('Settled') : mine ? tr('You will get') : tr('You have to pay')}</small><strong>{tk(left)}</strong></div>
    <div className="meterrow"><span>{tr('Repaid')}</span><b>{num(part)}%</b></div><div className="meter" role="img" aria-label={`${tr('Repaid')} ${num(part)}%`}><i style={{ width: `${part}%` }} /></div></div>; };
  return (
    <div className="stack">
      <section className="sheet personhead"><Link className="x noprint" href="/payables" aria-label={tr('Back')} title={tr('Back')}><ArrowLeft size={20} aria-hidden /></Link><Avatar name={p.name} size={60} />
        <div className="payer"><h1>{p.name}</h1><span>{p.net === 0 ? <span className="badge info">{tr('Settled')}</span> : <span className={`badge ${p.net > 0 ? 'good' : 'warn'}`}>{p.net > 0 ? <ArrowDownLeft size={15} aria-hidden /> : <ArrowUpRight size={15} aria-hidden />}{p.net > 0 ? tr('Receivable') : tr('Payable')} {tk(Math.abs(p.net))}</span>}{last?.return_on && p.net !== 0 && last.return_on < today && <span className="badge bad">{tr('Late')}</span>}</span></div>
        <div className="row noprint">{edit && p.net !== 0 && <Popup label={tr('Message')} title={tr('Message to {name}', { name: p.name })} look="btn quiet" icon={<MessageSquareText size={18} aria-hidden />}><LoanMessage who={p} sms={sms} /></Popup>}{edit && <Popup label={tr('New entry')} sub={p.name} look="btn soft" icon={<Plus size={18} aria-hidden />}><LoanForm kind={p.net < 0 ? 'loan_in' : 'loan_given'} who={p} today={today} sms={sms} /></Popup>}{edit && p.gave > p.back && repay('loan_back', p.took > p.repaid ? tr('They paid back') : tr('Repayment'))}{edit && p.took > p.repaid && repay('loan_out', p.gave > p.back ? tr('I paid back') : tr('Repayment'))}<PrintButton /></div></section>
      <div className="three-up">
        <section className="sheet"><div className="head"><h2><User size={19} aria-hidden />{tr('Personal details')}</h2>{edit && <Popup label={tr('Edit')} title={tr('Phone and address')} sub={p.name} look="link plain"><LoanPersonForm who={p} /></Popup>}</div>
          <dl className="cells">{cell(tr('ID'), `#${digits(p.id)}`)}{cell(tr('Phone'), p.phone && <a href={callLink(p.phone)}>{digits(p.phone)}</a>)}{cell(tr('Address'), p.place, true)}{cell(tr('Reason'), last?.particulars, true)}</dl></section>
        <section className="sheet"><h2><CalendarDays size={19} aria-hidden />{tr('Dates and witnesses')}</h2>
          <dl className="cells">{cell(tr('Date'), last && day(last.date))}{cell(tr('Repayment date'), last?.return_on && <span className={last.return_on < today && p.net !== 0 ? 'late' : ''}>{day(last.return_on)}</span>)}{cell(tr('Witness 1'), last?.witness1)}{cell(tr('Witness 2'), last?.witness2)}{cell(tr('Number of entries'), num(rows.length), true)}</dl></section>
        <section className="sheet"><h2><CreditCard size={19} aria-hidden />{tr('Money')}</h2>{p.gave > 0 && money(p.gave, p.back, true)}{(p.took > 0 || p.repaid > 0) && money(p.took, p.repaid, false)}</section>
      </div>
      <section className="sheet"><h2>{tr('History')} <span className="count">{num(rows.length)}</span></h2><Cards><thead><tr><th>{tr('Date')}</th><th>{tr('Details')}</th><th className="num">{tr('Given')}</th><th className="num">{tr('Taken')}</th><th className="num">{tr('Repaid')}</th><th className="num">{tr('Balance')}</th>{edit && <th className="noprint" />}</tr></thead>
        <tbody>{lines.map(({ e, run: r }) => <tr key={e.id}><td>{day(e.date)}</td><td>{e.particulars}<span className="sub">{[e.return_on && tr('To be repaid by {d}', { d: day(e.return_on) }), [e.witness1, e.witness2].filter(Boolean).length > 0 && `${tr('Witnesses')}: ${[e.witness1, e.witness2].filter(Boolean).join(', ')}`, e.account !== 'cash' && tr('not in the cash book')].filter(Boolean).join('. ')}</span></td><td className="num">{e.category === 'loan_given' ? tk(e.amount) : ''}</td><td className="num">{e.category === 'loan_in' ? tk(e.amount) : ''}</td><td className="num">{!isNew(e) ? tk(e.amount) : ''}</td><td className="num strong">{tk(Math.abs(r))}{r !== 0 && <span className="sub">{r > 0 ? tr('you will get') : tr('you owe')}</span>}</td>{edit && <td className="noprint"><span className="acts"><Popup label={tr('Edit')} title={tr('Edit entry')} sub={p.name} look="link plain"><LoanForm row={e} who={p} today={today} sms={sms} /></Popup><Delete action={deleteLoan} id={e.id} what={`${e.particulars}, ${tk(e.amount)}`} /></span></td>}</tr>)}</tbody></Cards></section>
    </div>
  );
}
