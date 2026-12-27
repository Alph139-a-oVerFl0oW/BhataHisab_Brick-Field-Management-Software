import { ArrowDownLeft, ArrowUpRight, ChevronRight, MessageSquareText, Plus, Scale } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser, type Entry } from '@/lib/api';
import { latinDigits, todayDhaka } from '@/lib/format';
import { link, word, type Search } from '@/lib/list';
import { Popup } from '@/components/Window';
import { Finder, ListHead } from '@/components/Lists';
import { LoanForm, LoanMessage, LoanMessages, type LoanPerson, type LoanSms } from '@/components/LoanForms';

export const generateMetadata = async () => ({ title: (await ui()).tr('Payables & receivables') });
type Kind = 'due' | 'advance' | 'bill' | 'loan';
type Row = { id: number; name: string; phone: string | null; place: string | null; kind: Kind; amount: number; who?: LoanPerson };
const KINDS: Record<Kind, string> = { loan: 'Given or taken', due: 'Customer due', bill: 'Unpaid bill', advance: 'Bricks paid in advance' };
export default async function Payables({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk, day, digits } = await ui();
  const user = await requireUser('loans'), edit = user.role !== 'employee', today = todayDhaka(), q = word((await searchParams).q);
  const [{ rows: khata, people, unnamed, sms, all: full }, options] = await Promise.all([get<{ rows: Row[]; people: LoanPerson[]; unnamed: Entry[]; sms: LoanSms; all: boolean }>('payables'), getFormData()]);
  const open = people.filter((p) => p.net !== 0), done = people.filter((p) => p.net === 0);
  const plain = (s: string) => latinDigits(s).replace(/[\s-]/g, '').toLowerCase();
  const rows = [...open.map((p): Row => ({ id: p.id, name: p.name, phone: p.phone, place: p.place, kind: 'loan', amount: p.net, who: p })), ...khata].filter((r) => !q || [r.name, r.phone, r.place].some((x) => x && plain(x).includes(plain(q))));
  const size = (a: Row, b: Row) => Number(!a.who) - Number(!b.who) || Math.abs(b.amount) - Math.abs(a.amount), sum = (l: Row[]) => l.reduce((a, r) => a + Math.abs(r.amount), 0);
  const inn = rows.filter((r) => r.amount > 0).sort(size), pay = rows.filter((r) => r.amount < 0).sort(size), net = sum(inn) - sum(pay);
  // Where the details of each amount are written
  const href = (r: Row) => (r.kind === 'loan' ? `/payables/${r.id}` : r.kind === 'due' ? link('/dues', { q: r.name }) : r.kind === 'advance' ? link('/deposits', { q: r.name }) : user.access.includes('people') ? `/parties/${r.id}` : '/payments');
  const list = (title: string, side: 'get' | 'pay', l: Row[], empty: string) => {
    const kinds = (Object.keys(KINDS) as Kind[]).map((k) => [k, sum(l.filter((r) => r.kind === k))] as const).filter(([, v]) => v > 0), look = side === 'get' ? 'good' : 'warn';
    return <section className={`sheet debts ${side}`}><div className="head"><h2>{title} <span className="count">{num(l.length)}</span></h2><b className={look}>{tk(sum(l))}</b></div>
      {kinds.length > 1 && <p className="muted small" style={{ marginBottom: 10 }}>{kinds.map(([k, v]) => `${tr(KINDS[k])} ${tk(v)}`).join(', ')}</p>}
      <ul>{l.map((r, i) => <li key={`${r.kind}${r.id}`}><Link href={href(r)}><b>{num(i + 1)}. {r.name}</b><small>{[r.kind !== 'loan' && tr(KINDS[r.kind]), r.phone && digits(r.phone), r.place].filter(Boolean).join(', ') || tr('Phone not written')}</small>{r.who?.return_on && <small className={r.who.return_on < today ? 'late' : ''}>{r.who.return_on < today ? tr('Was to be repaid by {d}', { d: day(r.who.return_on) }) : tr('To be repaid by {d}', { d: day(r.who.return_on) })}</small>}</Link><span className={`badge ${look}`}>{tk(Math.abs(r.amount))}</span>
        {edit && r.who && <Popup label={tr('Message')} title={tr('Message to {name}', { name: r.name })} look="link plain" icon={<MessageSquareText size={16} aria-hidden />}><LoanMessage who={r.who} sms={sms} /></Popup>}<Link className="x noprint" href={href(r)} aria-label={tr('Khata of {name}', { name: r.name })}><ChevronRight size={19} aria-hidden /></Link></li>)}</ul>
      {!l.length && <p className="empty">{q ? tr('Nothing found.') : empty}</p>}</section>;
  };
  return (
    <div className="stack"><ListHead title={tr('Payables & receivables')} sub={tr('All the money you will get, and all the money you have to pay.')}>
      {edit && open.length > 0 && <Popup label={tr('Send SMS')} title={tr('Remind people')} look="btn soft" icon={<MessageSquareText size={18} aria-hidden />}><LoanMessages people={open} sms={sms} /></Popup>}
      {edit && <Popup label={tr('New entry')} sub={tr('Money you gave to someone, or took from someone.')} icon={<Plus size={18} aria-hidden />}><LoanForm people={options.parties} today={today} sms={sms} /></Popup>}</ListHead>
      <dl className="figures trio"><div className="fig good"><i><ArrowDownLeft size={22} aria-hidden /></i><div><dt>{tr('You will get')}</dt><dd className="good">{tk(sum(inn))}</dd></div></div><div className="fig warn"><i><ArrowUpRight size={22} aria-hidden /></i><div><dt>{tr('You have to pay')}</dt><dd>{tk(sum(pay))}</dd></div></div><div className="fig"><i><Scale size={22} aria-hidden /></i><div><dt>{tr('Difference')}</dt><dd className={net < 0 ? 'bad' : ''}>{tk(net)}<span className="sub">{net < 0 ? tr('you have to pay more') : net > 0 ? tr('you will get more') : ''}</span></dd></div></div></dl>
      <Finder q={q} search={tr('Name, phone or address')} reset={q ? '/payables' : undefined} />
      <div className="two">{list(tr('Receivables'), 'get', inn, tr('Nobody has to pay you.'))}{list(tr('Payables'), 'pay', pay, tr('You have to pay nobody.'))}</div>
      {!q && unnamed.length > 0 && <section className="sheet"><h2>{tr('Loan entries without a name')}</h2><p className="muted" style={{ margin: '4px 0 10px' }}>{tr('These are not counted above. Open one and write the name.')}</p><ul className="plainlist">{unnamed.map((e) => <li key={e.id}><span>{edit ? <Link href={`/entries/${e.id}`}>{e.particulars}</Link> : e.particulars}<span className="sub">{day(e.date)}, {tr(e.category_name)}</span></span><b>{tk(e.amount)}</b></li>)}</ul></section>}
      {!q && done.length > 0 && <p className="muted">{tr('Settled')}: {done.map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link href={`/payables/${p.id}`}>{p.name}</Link></span>)}</p>}
      <p className="muted small">{full ? tr('Customer dues, advance deposits and unpaid bills come here from the khata by themselves. Salaries are on the Payroll page.') : tr('Customer dues or unpaid bills are not included, because you do not have those pages.')}</p>
    </div>
  );
}
