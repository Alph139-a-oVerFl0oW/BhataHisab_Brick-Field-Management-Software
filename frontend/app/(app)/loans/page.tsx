import { ArrowDownLeft, ArrowUpRight, ChevronRight, MessageSquareText, Scale } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser, type Entry } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { Popup } from '@/components/Window';
import { ListHead } from '@/components/Lists';
import { LoanForm, LoanMessage, type LoanPerson, type LoanSms } from '@/components/LoanForms';

export const generateMetadata = async () => ({ title: (await ui()).tr('Loans') });
export default async function Loans() {
  const { tr, num, tk, day, digits } = await ui();
  const edit = (await requireUser('loans')).role !== 'employee', today = todayDhaka();
  const [{ people, unnamed, sms }, options] = await Promise.all([get<{ people: LoanPerson[]; unnamed: Entry[]; sms: LoanSms }>('loans'), getFormData()]);
  const size = (a: LoanPerson, b: LoanPerson) => Math.abs(b.net) - Math.abs(a.net), sum = (l: LoanPerson[]) => l.reduce((a, p) => a + Math.abs(p.net), 0);
  const theirs = people.filter((p) => p.net > 0).sort(size), ours = people.filter((p) => p.net < 0).sort(size), done = people.filter((p) => p.net === 0), net = sum(theirs) - sum(ours);
  const list = (title: string, look: string, rows: LoanPerson[], empty: string) => (
    <section className="sheet debts"><div className="head"><h2>{title} <span className="count">{num(rows.length)}</span></h2><b className={look}>{tk(sum(rows))}</b></div>
      <ul>{rows.map((p) => <li key={p.id}><Link href={`/loans/${p.id}`}><b>{p.name}</b><small>{[p.phone && digits(p.phone), p.place].filter(Boolean).join(', ') || tr('Phone not written')}</small></Link><span className={`badge ${look}`}>{tk(Math.abs(p.net))}</span>
        {edit && <Popup label={tr('Message')} title={tr('Message to {name}', { name: p.name })} look="link plain" icon={<MessageSquareText size={16} aria-hidden />}><LoanMessage who={p} sms={sms} /></Popup>}<Link className="x noprint" href={`/loans/${p.id}`} aria-label={tr('Khata of {name}', { name: p.name })}><ChevronRight size={19} aria-hidden /></Link></li>)}</ul>
      {!rows.length && <p className="empty">{empty}</p>}</section>
  );
  return (
    <div className="stack"><ListHead title={tr('Loans (dena-paona)')} sub={tr('Money you lent, and money you borrowed.')}>
      {edit && <Popup label={tr('Borrowed money')} title={tr('Money borrowed')} look="btn soft" icon={<ArrowDownLeft size={18} aria-hidden />}><LoanForm kind="loan_in" people={options.parties} today={today} /></Popup>}
      {edit && <Popup label={tr('Lent money')} title={tr('Money lent')} icon={<ArrowUpRight size={18} aria-hidden />}><LoanForm kind="loan_given" people={options.parties} today={today} /></Popup>}</ListHead>
      <dl className="figures trio"><div className="fig good"><i><ArrowUpRight size={22} aria-hidden /></i><div><dt>{tr('You will get')}</dt><dd className="good">{tk(sum(theirs))}</dd></div></div><div className="fig warn"><i><ArrowDownLeft size={22} aria-hidden /></i><div><dt>{tr('You owe')}</dt><dd>{tk(sum(ours))}</dd></div></div><div className="fig"><i><Scale size={22} aria-hidden /></i><div><dt>{tr('Difference')}</dt><dd className={net < 0 ? 'bad' : ''}>{tk(net)}<span className="sub">{net < 0 ? tr('you owe more') : net > 0 ? tr('you will get more') : ''}</span></dd></div></div></dl>
      <div className="two">{list(tr('People who owe you'), 'good', theirs, tr('Nobody owes you a loan.'))}{list(tr('People you owe'), 'warn', ours, tr('You owe nobody a loan.'))}</div>
      {unnamed.length > 0 && <section className="sheet"><h2>{tr('Loan entries without a name')}</h2><p className="muted" style={{ margin: '4px 0 10px' }}>{tr('These are not counted above. Open one and write the name.')}</p><ul className="plainlist">{unnamed.map((e) => <li key={e.id}><span>{edit ? <Link href={`/entries/${e.id}`}>{e.particulars}</Link> : e.particulars}<span className="sub">{day(e.date)}, {tr(e.category_name)}</span></span><b>{tk(e.amount)}</b></li>)}</ul></section>}
      {done.length > 0 && <p className="muted">{tr('Settled')}: {done.map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link href={`/loans/${p.id}`}>{p.name}</Link></span>)}</p>}
    </div>
  );
}
