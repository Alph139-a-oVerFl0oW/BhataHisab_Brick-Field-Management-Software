import { OFFICE } from '@/lib/constants';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import Link from 'next/link';

export const generateMetadata = async () => ({ title: (await ui()).tr('Brick sales') });
export default async function Sales({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { tr, num, day } = await ui();
  const user = await requireUser(OFFICE);
  const due = (await searchParams).show === 'due';
  const { rows: every, from, to } = await get<{ rows: { id: number; no: string; date: string; customer: string; phone: string | null; area: string | null; delivered: number; qty: number | null; total: number; paid: number }[]; from: string; to: string }>('sales');
  const all = every.filter((r) => r.date >= from && r.date <= to);
  const rows = due ? every.filter((r) => r.total > r.paid) : all;
  const s = (f: (r: (typeof all)[number]) => number) => rows.reduce((a, r) => a + f(r), 0);
  return (
    <div className="stack">
      <div className="head"><h1>{tr('Brick sales')}</h1>{user.role !== 'employee' && <Link className="btn" href="/sales/new">{tr('New brick sale')}</Link>}</div>
      <nav className="tabs" aria-label={tr('Filter')}><Link href="/sales" aria-current={!due || undefined}>{tr('All sales')}</Link><Link href="/sales?show=due" aria-current={due || undefined}>{tr('With money due')}</Link></nav>
      <div className="sheet scroll"><table><thead><tr><th>{tr('Challan')}</th><th>{tr('Date')}</th><th>{tr('Customer')}</th><th className="num">{tr('Bricks')}</th><th className="num">{tr('Total')}</th><th className="num">{tr('Received')}</th><th className="num">{tr('Due')}</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td><Link href={`/sales/${r.id}`}>{r.no}</Link></td><td>{day(r.date)}</td><td>{r.customer}<span className="sub">{[r.area, r.phone].filter(Boolean).join(', ')}</span></td><td className="num">{r.qty ? <>{num(r.qty)}{r.delivered < r.qty && <span className="sub">{tr('{n} to deliver', { n: num(r.qty - r.delivered) })}</span>}</> : <span className="muted">{tr('Not recorded')}</span>}</td><td className="num">{num(r.total)}</td><td className="num">{num(r.paid)}</td><td className={`num ${r.total > r.paid ? 'bad strong' : ''}`}>{num(r.total - r.paid)}</td></tr>)}
          {!rows.length && <tr><td colSpan={7} className="empty">{due ? tr('No customer owes money.') : tr('No sales yet. Add the first one with New brick sale.')}</td></tr>}</tbody>
        <tfoot><tr><td colSpan={3}>{tr('Total')}</td><td className="num">{num(s((r) => r.qty ?? 0))}</td><td className="num">{num(s((r) => r.total))}</td><td className="num">{num(s((r) => r.paid))}</td><td className="num">{num(s((r) => r.total - r.paid))}</td></tr></tfoot></table></div>
    </div>
  );
}
