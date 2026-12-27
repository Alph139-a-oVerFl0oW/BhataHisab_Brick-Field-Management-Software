import { ArrowDownLeft, ArrowUpRight, Scale } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { link, word, type Search } from '@/lib/list';
import { Finder, ListHead } from '@/components/Lists';

export const generateMetadata = async () => ({ title: (await ui()).tr('Payables & receivables') });
type Row = { id: number; name: string; phone: string | null; place: string | null; kind: 'due' | 'advance' | 'bill' | 'loan'; amount: number };
const KINDS = { due: 'Customer due', advance: 'Bricks paid in advance', bill: 'Unpaid bill', loan: 'Loan' };
export default async function Payables({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk, digits } = await ui();
  const user = await requireUser('dues'), q = word((await searchParams).q);
  const { rows: all, bills, loans } = await get<{ rows: Row[]; bills: boolean; loans: boolean }>('payables');
  const rows = q ? all.filter((r) => [r.name, r.phone, r.place].some((x) => x?.toLowerCase().includes(q.toLowerCase()))) : all;
  const size = (a: Row, b: Row) => Math.abs(b.amount) - Math.abs(a.amount), sum = (l: Row[]) => l.reduce((a, r) => a + Math.abs(r.amount), 0);
  const inn = rows.filter((r) => r.amount > 0).sort(size), pay = rows.filter((r) => r.amount < 0).sort(size), net = sum(inn) - sum(pay);
  // Where the details of each amount are written
  const open = (r: Row) => (r.kind === 'loan' ? `/loans/${r.id}` : r.kind === 'due' ? link('/dues', { q: r.name }) : r.kind === 'advance' ? link('/deposits', { q: r.name }) : user.access.includes('people') ? `/parties/${r.id}` : '/payments');
  const list = (title: string, look: string, l: Row[], empty: string) => {
    const kinds = (Object.keys(KINDS) as Row['kind'][]).map((k) => [k, sum(l.filter((r) => r.kind === k))] as const).filter(([, v]) => v > 0);
    return <section className="sheet debts"><div className="head"><h2>{title} <span className="count">{num(l.length)}</span></h2><b className={look}>{tk(sum(l))}</b></div>
      {kinds.length > 1 && <p className="muted small" style={{ marginBottom: 10 }}>{kinds.map(([k, v]) => `${tr(KINDS[k])} ${tk(v)}`).join(', ')}</p>}
      <ul>{l.map((r) => <li key={`${r.kind}${r.id}`}><Link href={open(r)}><b>{r.name}</b><small>{[tr(KINDS[r.kind]), r.phone && digits(r.phone), r.place].filter(Boolean).join(', ')}</small></Link><span className={`badge ${look}`}>{tk(Math.abs(r.amount))}</span></li>)}</ul>
      {!l.length && <p className="empty">{q ? tr('Nothing found.') : empty}</p>}</section>;
  };
  return (
    <div className="stack"><ListHead title={tr('Payables & receivables')} sub={tr('All the money you will get, and all the money you have to pay.')} />
      <dl className="figures trio"><div className="fig good"><i><ArrowDownLeft size={22} aria-hidden /></i><div><dt>{tr('You will get')}</dt><dd className="good">{tk(sum(inn))}</dd></div></div><div className="fig warn"><i><ArrowUpRight size={22} aria-hidden /></i><div><dt>{tr('You have to pay')}</dt><dd>{tk(sum(pay))}</dd></div></div><div className="fig"><i><Scale size={22} aria-hidden /></i><div><dt>{tr('Difference')}</dt><dd className={net < 0 ? 'bad' : ''}>{tk(net)}<span className="sub">{net < 0 ? tr('you have to pay more') : net > 0 ? tr('you will get more') : ''}</span></dd></div></div></dl>
      <Finder q={q} search={tr('Name, phone or address')} reset={q ? '/payables' : undefined} />
      <div className="two">{list(tr('Receivables'), 'good', inn, tr('Nobody has to pay you.'))}{list(tr('Payables'), 'warn', pay, tr('You have to pay nobody.'))}</div>
      <p className="muted small">{tr('It is worked out from your challans, bills and loans. Salaries are on the Payroll page. A person who was paid without a bill is not counted, because the khata does not say what the work was worth.')}{!(bills && loans) && ` ${tr('Unpaid bills or loans are not included, because you do not have those pages.')}`}</p>
    </div>
  );
}
