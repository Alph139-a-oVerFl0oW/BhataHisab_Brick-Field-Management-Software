import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser, type Entry } from '@/lib/api';
import { word, type Search } from '@/lib/list';
import { Finder, ListHead } from '@/components/Lists';

export const generateMetadata = async () => ({ title: (await ui()).tr('Search the cash book') });
export default async function CashSearch({ searchParams }: { searchParams: Search }) {
  const { tr, num, day } = await ui();
  const edit = (await requireUser('cash')).role !== 'employee';
  const q = word((await searchParams).q);
  const { rows } = await get<{ rows: Entry[] }>('cashbook/search', { q });
  const sum = (k: string) => rows.filter((e) => e.kind === k).reduce((a, e) => a + e.amount, 0);
  return (
    <div className="stack"><ListHead title={tr('Search the cash book')} sub={q}><Link className="btn quiet" href="/cashbook">{tr('Cash book')}</Link></ListHead>
      <Finder q={q} search={tr('Name, details or challan no')} />
      <div className="sheet scroll"><table><thead><tr><th>{tr('Date')}</th><th>{tr('Particulars')}</th><th className="num">{tr('Received')}</th><th className="num">{tr('Spent')}</th></tr></thead>
        <tbody>{rows.map((e) => <tr key={e.id}><td><Link href={`/cashbook?date=${e.date}`}>{day(e.date)}</Link></td><td>{edit ? <Link className="plain" href={`/entries/${e.id}`}>{e.particulars}</Link> : e.particulars}<span className="sub">{[tr(e.category_name), e.party_name].filter(Boolean).join(', ')}</span></td><td className="num">{e.kind === 'in' ? num(e.amount) : ''}</td><td className="num">{e.kind === 'out' ? num(e.amount) : ''}</td></tr>)}
          {!rows.length && <tr><td colSpan={4} className="empty">{q ? tr('Nothing matches this search.') : tr('Type a name or a word to search every day at once.')}</td></tr>}</tbody>
        {rows.length > 0 && <tfoot><tr><td colSpan={2}>{tr('Total of {n} entries', { n: num(rows.length) })}</td><td className="num">{num(sum('in'))}</td><td className="num">{num(sum('out'))}</td></tr></tfoot>}</table></div></div>
  );
}
