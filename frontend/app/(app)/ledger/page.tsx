import Link from 'next/link';
import { BookOpenText, ChartNoAxesCombined, LayoutGrid } from 'lucide-react';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { link, word, type Search } from '@/lib/list';
import { PARTY_TYPES, type PartyType } from '@/lib/constants';
import { Finder, ListHead } from '@/components/Lists';

export const generateMetadata = async () => ({ title: (await ui()).tr('Ledger') });
type Row = { category: string; party_id: number | null; name: string | null; type: PartyType | null; season: number; unit: string; paid: number; billed: number; qty: number };
type Data = { now: number; seasons: { id: number; name: string }[]; groups: { id: string; name: string }[]; rows: Row[] };
type Sum = { paid: number; billed: number; qty: Record<string, number> };
const add = (rows: Row[]): Sum => rows.reduce<Sum>((a, r) => ({ paid: a.paid + r.paid, billed: a.billed + r.billed, qty: r.qty ? { ...a.qty, [r.unit]: (a.qty[r.unit] ?? 0) + r.qty } : a.qty }), { paid: 0, billed: 0, qty: {} });
const by = <K,>(rows: Row[], key: (r: Row) => K) => { const m = new Map<K, Row[]>(); for (const r of rows) m.set(key(r), [...(m.get(key(r)) ?? []), r]); return m; };

/** Costs in groups (majee, coal, office…), and inside each group the people it was paid to. */
export default async function Ledger({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk, digits } = await ui();
  const user = await requireUser('people');
  const sp = await searchParams, q = word(sp.q), find = q?.toLowerCase(), compare = sp.view === 'seasons', people = sp.by === 'person', group = word(sp.group);
  const { now, seasons, groups, rows } = await get<Data>('ledger');
  const title = (id: string) => tr(groups.find((g) => g.id === id)?.name ?? id), hit = (...x: (string | null)[]) => !find || x.some((s) => s?.toLowerCase().includes(find));
  const units = (s: Sum) => Object.entries(s.qty).filter(([, n]) => n).map(([u, n]) => `${num(n)}${u ? ` ${tr(u)}` : ''}`).join(', ');
  const who = (r: Row) => r.name ?? tr('Name not written');
  const tabs: [React.ReactNode, string, boolean][] = [[<LayoutGrid key="g" size={17} aria-hidden />, 'Groups', !compare], [<ChartNoAxesCombined key="s" size={17} aria-hidden />, 'Compare seasons', compare]];
  const switcher = <nav className="tabs noprint" aria-label={tr('Lists')}>{tabs.map(([icon, t, on]) => <Link key={t} href={link('/ledger', { view: t === 'Groups' ? undefined : 'seasons' })} aria-current={on || undefined}>{icon}{tr(t)}</Link>)}</nav>;

  if (compare) {
    const cols = seasons.filter((s) => s.id === now || rows.some((r) => r.season === s.id));
    const lines = [...by(rows, (r) => (people ? `${r.party_id}` : r.category))].map(([k, list]) => ({ k, list, id: list[0].party_id, name: people ? who(list[0]) : title(k), sub: people && list[0].type ? tr(PARTY_TYPES[list[0].type]) : '', all: add(list).paid })).filter((l) => hit(l.name)).sort((a, b) => b.all - a.all);
    const cell = (s: Sum) => (s.paid || s.billed || units(s) ? <><span className="good strong">{s.paid ? tk(s.paid) : '–'}</span><span className="sub">{units(s)}</span></> : <span className="muted">–</span>);
    return (
      <div className="stack"><ListHead title={tr('Ledger')} sub={tr('What was paid in each season, and how much work or goods came for it.')} /><div className="row">{switcher}<nav className="tabs noprint" aria-label={tr('Lists')}><Link href={link('/ledger', { view: 'seasons', q })} aria-current={!people || undefined}>{tr('By group')}</Link><Link href={link('/ledger', { view: 'seasons', by: 'person', q })} aria-current={people || undefined}>{tr('By person')}</Link></nav></div>
        <Finder q={q} search={people ? tr('Name') : tr('Group name')} keep={{ view: 'seasons', by: people ? 'person' : undefined }} reset={q ? link('/ledger', { view: 'seasons', by: people ? 'person' : undefined }) : undefined} />
        <div className="sheet scroll seasons"><table><thead><tr><th>{people ? tr('Name') : tr('Group name')}</th>{cols.map((s) => <th key={s.id} className="num">{digits(s.name)}</th>)}</tr></thead>
          <tbody>{lines.map((l) => <tr key={l.k}><td>{people ? (l.id ? <Link href={`/parties/${l.id}`}>{l.name}</Link> : l.name) : <Link href={link('/ledger', { group: l.k })}>{l.name}</Link>}{l.sub && <span className="sub">{l.sub}</span>}</td>{cols.map((s) => <td key={s.id} className="num">{cell(add(l.list.filter((r) => r.season === s.id)))}</td>)}</tr>)}
            {!lines.length && <tr><td colSpan={cols.length + 1} className="empty">{q ? tr('Nothing matches this search.') : tr('No payment is recorded yet.')}</td></tr>}</tbody>
          {lines.length > 0 && <tfoot><tr><td>{tr('Total')}</td>{cols.map((s) => <td key={s.id} className="num">{tk(add(lines.flatMap((l) => l.list).filter((r) => r.season === s.id)).paid)}</td>)}</tr></tfoot>}</table></div></div>
    );
  }

  const mine = rows.filter((r) => r.season === now);
  if (group && groups.some((g) => g.id === group)) {
    const list = [...by(mine.filter((r) => r.category === group), (r) => r.party_id)].map(([id, l]) => ({ id, name: who(l[0]), type: l[0].type, s: add(l) })).filter((l) => hit(l.name)).sort((a, b) => b.s.paid - a.s.paid || b.s.billed - a.s.billed);
    const all = add(mine.filter((r) => r.category === group));
    return (
      <div className="stack"><ListHead title={title(group)} sub={tr('Everyone in this group.')}><Link className="btn quiet" href="/ledger">{tr('All groups')}</Link></ListHead>
        <Finder q={q} search={tr('Name')} keep={{ group }} reset={q ? link('/ledger', { group }) : undefined} />
        <dl className="figures"><div><dt>{tr('Paid')}</dt><dd>{tk(all.paid)}</dd></div><div><dt>{tr('Work or bills')}</dt><dd>{tk(all.billed)}</dd></div><div><dt>{tr('Quantity')}</dt><dd>{units(all) || num(0)}</dd></div><div><dt>{tr('Ledgers')}</dt><dd>{num(list.filter((l) => l.id).length)}</dd></div></dl>
        <div className="sheet scroll"><table><thead><tr><th>{tr('Name')}</th><th className="num">{tr('Quantity')}</th><th className="num">{tr('Work or bills')}</th><th className="num">{tr('Paid')}</th></tr></thead>
          <tbody>{list.map((l) => <tr key={l.id ?? 0}><td>{l.id ? <Link href={`/parties/${l.id}`}>{l.name}</Link> : user.access.includes('reports') ? <Link className="plain" href={`/reports?category=${group}`}>{l.name}</Link> : l.name}{l.type && <span className="sub">{tr(PARTY_TYPES[l.type])}</span>}</td><td className="num">{units(l.s)}</td><td className="num">{num(l.s.billed || null)}</td><td className="num strong">{num(l.s.paid || null)}</td></tr>)}
            {!list.length && <tr><td colSpan={4} className="empty">{q ? tr('Nothing matches this search.') : tr('No payment is recorded yet.')}</td></tr>}</tbody></table></div></div>
    );
  }

  const cards = [...by(mine, (r) => r.category)].map(([id, l]) => ({ id, name: title(id), s: add(l), names: [...new Set(l.filter((r) => r.party_id).map(who))] })).filter((c) => hit(c.name, ...c.names)).sort((a, b) => b.s.paid - a.s.paid || b.s.billed - a.s.billed);
  return (
    <div className="stack"><ListHead title={tr('Ledger')} sub={tr('Where your money goes, group by group.')} />{switcher}
      <Finder q={q} search={tr('Group or person')} reset={q ? '/ledger' : undefined} />
      <p className="muted">{tr('{n} groups, {a} paid', { n: num(cards.length), a: tk(cards.reduce((a, c) => a + c.s.paid, 0)) })}</p>
      <div className="groups">{cards.map((c) => <Link key={c.id} href={link('/ledger', { group: c.id })}><i><BookOpenText size={24} aria-hidden /></i><span><b>{c.name}</b><strong>{tk(c.s.paid)}</strong><small>{[c.names.length ? tr('Ledgers: {n}', { n: num(c.names.length) }) : '', units(c.s)].filter(Boolean).join(', ')}</small></span></Link>)}</div>
      {!cards.length && <p className="sheet empty">{q ? tr('Nothing matches this search.') : tr('No payment is recorded yet.')}</p>}</div>
  );
}
