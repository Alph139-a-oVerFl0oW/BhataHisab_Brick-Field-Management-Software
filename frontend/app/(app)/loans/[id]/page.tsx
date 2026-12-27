import { ArrowDownLeft, ArrowUpRight, MessageSquareText } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, requireUser, type Entry } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { callLink } from '@/lib/phone';
import { Popup } from '@/components/Window';
import { Cards } from '@/components/Cards';
import { PrintButton } from '@/components/Print';
import { Delete } from '@/components/Delete';
import { LoanForm, LoanMessage, LoanPersonForm, type LoanKind, type LoanPerson, type LoanSms } from '@/components/LoanForms';
import { deleteEntry } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Loans') });
export default async function Loan({ params }: { params: Promise<{ id: string }> }) {
  const { tr, tk, day, digits } = await ui();
  const edit = (await requireUser('loans')).role !== 'employee', id = (await params).id, today = todayDhaka();
  if (!/^\d{1,10}$/.test(id)) notFound();
  const { person: p, rows, sms } = await get<{ person: LoanPerson; rows: Entry[]; sms: LoanSms }>(`loans/${id}`);
  const act = (kind: LoanKind, label: string, look: string) => <Popup label={label} title={label} sub={p.name} look={look} icon={kind === 'loan_given' || kind === 'loan_out' ? <ArrowUpRight size={18} aria-hidden /> : <ArrowDownLeft size={18} aria-hidden />}><LoanForm kind={kind} who={p} today={today} /></Popup>;
  // Above zero they owe you, below zero you owe them
  let run = 0;
  const lines = rows.map((e) => ({ e, run: (run = Math.round((run + (e.kind === 'out' ? e.amount : -e.amount)) * 100) / 100) })).reverse();
  return (
    <div className="stack">
      <div className="head"><div><h1>{p.name}</h1><p>{p.phone ? <a href={callLink(p.phone)}>{digits(p.phone)}</a> : tr('Phone not written')}{p.place && `, ${p.place}`}</p></div><div className="row noprint"><Link className="btn quiet" href="/loans">{tr('All loans')}</Link>{edit && <Popup label={tr('Phone and address')} sub={p.name} look="btn quiet"><LoanPersonForm who={p} /></Popup>}{edit && p.net !== 0 && <Popup label={tr('Message')} title={tr('Message to {name}', { name: p.name })} look="btn quiet" icon={<MessageSquareText size={18} aria-hidden />}><LoanMessage who={p} sms={sms} /></Popup>}<PrintButton /></div></div>
      <dl className="figures">{(p.gave > 0 || p.back > 0) && <><div><dt>{tr('You lent')}</dt><dd>{tk(p.gave)}</dd></div><div><dt>{tr('Came back')}</dt><dd>{tk(p.back)}</dd></div></>}{(p.took > 0 || p.repaid > 0) && <><div><dt>{tr('You borrowed')}</dt><dd>{tk(p.took)}</dd></div><div><dt>{tr('You repaid')}</dt><dd>{tk(p.repaid)}</dd></div></>}<div><dt>{p.net > 0 ? tr('You will get') : p.net < 0 ? tr('You owe') : tr('Balance')}</dt><dd className={p.net > 0 ? 'good' : p.net < 0 ? 'bad' : ''}>{p.net === 0 ? tr('Settled') : tk(Math.abs(p.net))}</dd></div></dl>
      {edit && <div className="row noprint">{p.gave > p.back && act('loan_back', tr('They paid back'), 'btn')}{p.took > p.repaid && act('loan_out', tr('I paid back'), 'btn')}{act('loan_given', tr('Lend more'), 'btn soft')}{act('loan_in', tr('Borrow more'), 'btn soft')}</div>}
      <section className="sheet"><Cards><thead><tr><th>{tr('Date')}</th><th>{tr('Particulars')}</th><th className="num">{tr('You gave')}</th><th className="num">{tr('You got')}</th><th className="num">{tr('Balance')}</th>{edit && <th className="noprint" />}</tr></thead>
        <tbody>{lines.map(({ e, run: r }) => <tr key={e.id}><td>{day(e.date)}</td><td>{e.particulars}<span className="sub">{[tr(e.category_name), e.account !== 'cash' && tr('not in the cash book')].filter(Boolean).join(', ')}</span></td><td className="num">{e.kind === 'out' ? tk(e.amount) : ''}</td><td className="num">{e.kind === 'in' ? tk(e.amount) : ''}</td><td className="num strong">{r === 0 ? tk(0) : <>{tk(Math.abs(r))}<span className="sub">{r > 0 ? tr('you will get') : tr('you owe')}</span></>}</td>{edit && <td className="noprint"><span className="acts"><Link className="chip" href={`/entries/${e.id}`}>{tr('Edit')}</Link><Delete action={deleteEntry} id={e.id} what={`${e.particulars}, ${tk(e.amount)}`} /></span></td>}</tr>)}</tbody></Cards></section>
    </div>
  );
}
