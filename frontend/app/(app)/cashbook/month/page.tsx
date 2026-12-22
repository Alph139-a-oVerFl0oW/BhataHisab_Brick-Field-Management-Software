import { OFFICE } from '@/lib/constants';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import Link from 'next/link';
import { addDays, monthEnd, todayDhaka } from '@/lib/format';
import { PrintButton } from '@/components/Print';

export const generateMetadata = async () => ({ title: (await ui()).tr('Month') });
export default async function Month({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { tr, num, day, monthName } = await ui();
  await requireUser(OFFICE);
  const { m } = await searchParams;
  const month = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : todayDhaka().slice(0, 7);
  const from = `${month}-01`, to = monthEnd(month);
  const { open, rows } = await get<{ open: number; rows: { date: string; i: number; o: number }[] }>('cashbook/month', { m: month });
  let bal = open;
  return (
    <div className="stack">
      <div className="head"><h1>{tr('Cash book')}, {monthName(month)}</h1><div className="row noprint"><Link className="btn quiet" href={`?m=${addDays(from, -1).slice(0, 7)}`}>{tr('Previous month')}</Link><Link className="btn quiet" href={`?m=${addDays(to, 1).slice(0, 7)}`}>{tr('Next month')}</Link><PrintButton /></div></div>
      <div className="sheet scroll"><table><thead><tr><th>{tr('Date')}</th><th className="num">{tr('Opening')}</th><th className="num">{tr('Received')}</th><th className="num">{tr('Spent')}</th><th className="num">{tr('Closing')}</th></tr></thead>
        <tbody>{rows.map((r) => { const o = bal; bal += r.i - r.o; return <tr key={r.date}><td><Link href={`/cashbook?date=${r.date}`}>{day(r.date)}</Link></td><td className="num">{num(o)}</td><td className="num">{num(r.i)}</td><td className="num">{num(r.o)}</td><td className="num strong">{num(bal)}</td></tr>; })}
          {!rows.length && <tr><td colSpan={5} className="empty">{tr('No entries in this month.')}</td></tr>}</tbody>
        <tfoot><tr><td>{tr('Total')}</td><td className="num">{num(open)}</td><td className="num">{num(rows.reduce((s, r) => s + r.i, 0))}</td><td className="num">{num(rows.reduce((s, r) => s + r.o, 0))}</td><td className="num">{num(bal)}</td></tr></tfoot></table></div>
    </div>
  );
}
