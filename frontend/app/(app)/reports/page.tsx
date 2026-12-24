import { ui } from '@/lib/ui';
import { get, requireUser, type Entry } from '@/lib/api';
import Link from 'next/link';
import { OFFICE, NON_COST } from '@/lib/constants';
import { PrintButton } from '@/components/Print';

export const generateMetadata = async () => ({ title: (await ui()).tr('Reports') });
export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; category?: string }> }) {
  const { tr, num, tk, day, monthName } = await ui();
  await requireUser(OFFICE);
  const sp = await searchParams;
  const { from, to, cats, rows, open, made, fuel, list } = await get<{ from: string; to: string; open: number; made: number; fuel: number; cats: { id: string; name: string; kind: string }[]; rows: { m: string; category: string; account: string; v: number }[]; list: Entry[] }>('reports', sp);
  const cat = cats.find((c) => c.id === sp.category);
  const kindOf = Object.fromEntries(cats.map((c) => [c.id, c.kind]));
  const months = [...new Set(rows.map((r) => r.m))].sort();
  const sum = (f: (r: (typeof rows)[number]) => boolean) => rows.filter(f).reduce((a, r) => a + r.v, 0);
  const cash = (k: string) => sum((r) => r.account === 'cash' && kindOf[r.category] === k);
  const cost = sum((r) => kindOf[r.category] === 'out' && !NON_COST.includes(r.category)), direct = sum((r) => r.account === 'direct'), owner = sum((r) => r.category === 'owner');
  const income = sum((r) => ['sale', 'other_sale', 'tractor_income', 'other_in', 'adjust_in'].includes(r.category));
  const table = (kind: string, title: string) => {
    const list = cats.filter((c) => c.kind === kind).map((c) => ({ c, t: sum((r) => r.category === c.id) })).filter((x) => x.t).sort((a, b) => b.t - a.t);
    return (
      <section className="sheet scroll"><h2>{title}</h2><table><thead><tr><th>{tr('Category')}</th>{months.map((m) => <th key={m} className="num">{monthName(m)}</th>)}<th className="num">{tr('Total')}</th></tr></thead>
        <tbody>{list.map(({ c, t }) => <tr key={c.id}><td><Link className="plain" href={`/reports?from=${from}&to=${to}&category=${c.id}`}>{tr(c.name)}</Link></td>{months.map((m) => <td key={m} className="num">{num(sum((r) => r.m === m && r.category === c.id) || null)}</td>)}<td className="num strong">{num(t)}</td></tr>)}</tbody>
        <tfoot><tr><td>{tr('Total')}</td>{months.map((m) => <td key={m} className="num">{num(sum((r) => r.m === m && kindOf[r.category] === kind))}</td>)}<td className="num">{num(sum((r) => kindOf[r.category] === kind))}</td></tr></tfoot></table></section>);
  };
  const filter = (
    <form className="filter noprint">{cat && <input type="hidden" name="category" value={cat.id} />}<label>{tr('From')}<input type="date" name="from" defaultValue={from} key={from} /></label><label>{tr('To')}<input type="date" name="to" defaultValue={to} key={to} /></label><button className="btn quiet">{tr('Show')}</button></form>);
  if (cat) return (
    <div className="stack"><div className="head"><div><h1>{tr(cat.name)}</h1><p>{tr('{a} to {b}', { a: day(from), b: day(to) })}</p></div><div className="row noprint"><Link className="btn quiet" href={`/reports?from=${from}&to=${to}`}>{tr('All categories')}</Link><PrintButton /></div></div>{filter}
      <div className="sheet scroll"><table><thead><tr><th>{tr('Date')}</th><th>{tr('Particulars')}</th><th className="num">{tr('Quantity')}</th><th className="num">{tr('Amount')}</th></tr></thead><tbody>{list.map((e) => <tr key={e.id}><td>{day(e.date)}</td><td><Link className="plain" href={`/entries/${e.id}`}>{e.particulars}</Link>{e.party_name && <span className="sub">{e.party_name}{e.account === 'direct' ? `, ${tr('outside the cash book')}` : ''}</span>}</td><td className="num">{e.qty ? `${num(e.qty)} ${tr(e.unit ?? '')}` : ''}</td><td className="num">{num(e.amount)}</td></tr>)}{!list.length && <tr><td colSpan={4} className="empty">{tr('Nothing in these dates.')}</td></tr>}</tbody><tfoot><tr><td colSpan={3}>{tr('Total of {n} entries', { n: num(list.length) })}</td><td className="num">{num(list.reduce((a, e) => a + e.amount, 0))}</td></tr></tfoot></table></div></div>);
  return (
    <div className="stack">
      <div className="head"><div><h1>{tr('Reports')}</h1><p>{tr('{a} to {b}', { a: day(from), b: day(to) })}</p></div><div className="row noprint"><PrintButton /><a className="btn quiet" href={`/api/export?from=${from}&to=${to}`}>{tr('Download a copy')}</a></div></div>{filter}
      <dl className="figures">
        <div><dt>{tr('Opening cash')}</dt><dd>{tk(open)}</dd></div><div><dt>{tr('Received in cash')}</dt><dd>{tk(cash('in'))}</dd></div><div><dt>{tr('Spent from cash')}</dt><dd>{tk(cash('out'))}</dd></div><div><dt>{tr('Closing cash')}</dt><dd>{tk(open + cash('in') - cash('out'))}</dd></div></dl>
      <dl className="figures">
        <div><dt>{tr('Owner money through cash')}</dt><dd>{tk(owner)}</dd></div><div><dt>{tr('Advances outside cash book')}</dt><dd>{tk(direct)}</dd></div><div><dt>{tr('Total cost')}</dt><dd>{tk(cost)}</dd></div><div><dt>{tr('Sales & other income received')}</dt><dd>{tk(income)}</dd></div><div><dt>{tr('Diesel recorded')}</dt><dd>{num(fuel)}{' '}{tr('ltr')}</dd></div></dl>
      <p className="muted small">{tr('Total cost includes advances and leaves out loans repaid or given. All season advances count as cost until the season is settled.')}{made > 0 && ` ${tr('{n} raw bricks have been made this season.', { n: num(made) })}`}</p>
      {table('out', tr('Spent by category'))}{table('in', tr('Received by category'))}
    </div>
  );
}
