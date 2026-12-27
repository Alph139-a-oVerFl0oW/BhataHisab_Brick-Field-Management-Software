import { Plus } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { date, link, word, type Search } from '@/lib/list';
import { DueList, type Due } from '@/components/DueList';
import { Cards } from '@/components/Cards';
import { Finder, ListHead } from '@/components/Lists';

export const generateMetadata = async () => ({ title: (await ui()).tr('Due khata') });
type Got = { id: number; date: string; amount: number; note: string | null; due_before: number | null; particulars: string; party_id: number | null; name: string | null; place: string | null; phone: string | null; pay_on: string | null; no: string | null };
const LISTS = { all: 'All dues', got: 'Collections', today: 'Will pay today' } as const;
export default async function Dues({ searchParams }: { searchParams: Search }) {
  const { tr, digits, num, tk, day } = await ui();
  const user = await requireUser('dues'), office = user.role !== 'employee', people = user.access.includes('people');
  const sp = await searchParams, list = sp.show === 'got' || sp.show === 'today' ? sp.show : 'all', today = todayDhaka();
  const q = word(sp.q), from = date(sp.from), to = date(sp.to);
  const tabs = (Object.keys(LISTS) as (keyof typeof LISTS)[]).map((k) => [link('/dues', { show: k === 'all' ? undefined : k }), tr(LISTS[k]), k === list] as [string, string, boolean]);
  const button = office && <Link className="btn" href="/dues/collect"><Plus size={18} aria-hidden />{tr('New collection')}</Link>;

  if (list === 'got') {
    const a = from ?? today, b = to && to >= a ? to : a;
    const { rows } = await get<{ rows: Got[] }>('receipts', { kind: 'due', q, from: q && !from ? undefined : a, to: q && !from ? undefined : b });
    return (
      <div className="stack"><ListHead title={a === today && b === today && !q ? tr('Today’s collections') : tr('Collections')} sub={q && !from ? undefined : a === b ? day(a, true) : `${day(a)} – ${day(b)}`} tabs={tabs}>{button}</ListHead>
        <Finder q={q} search={tr('Name, phone or receipt no')} from={q && !from ? null : a} to={q && !from ? null : b} keep={{ show: 'got' }} reset={q || from || to ? '/dues?show=got' : undefined} />
        <dl className="figures"><div><dt>{tr('Total collected')}</dt><dd>{tk(rows.reduce((s, r) => s + r.amount, 0))}</dd></div><div><dt>{tr('Collections')}</dt><dd>{num(rows.length)}</dd></div></dl>
        <div className="sheet"><Cards><thead><tr><th>{tr('Receipt no')}</th><th>{tr('Customer')}</th><th className="num">{tr('Was due')}</th><th className="num">{tr('Paid')}</th><th className="num">{tr('Due left')}</th><th>{tr('New date')}</th><th>{tr('Note')}</th></tr></thead>
          <tbody>{rows.map((r) => { const left = r.due_before == null ? null : Math.max(0, r.due_before - r.amount); return <tr key={r.id}><td><Link href={`/receipts/${r.id}`}>{digits(r.id)}</Link><span className="sub">{day(r.date)}</span></td><td>{r.name ?? r.particulars}<span className="sub">{[r.phone, r.place].filter(Boolean).join(', ')}</span></td><td className="num">{num(r.due_before)}</td><td className="num strong">{num(r.amount)}</td><td className="num">{num(left)}</td><td>{left ? day(r.pay_on) : ''}</td><td>{r.note}{r.no && <span className="sub">{tr('Challan')} {r.no}</span>}</td></tr>; })}
            {!rows.length && <tr><td colSpan={7} className="empty">{q ? tr('Nothing matches this search.') : tr('No due was collected on these dates.')}</td></tr>}</tbody></Cards></div></div>
    );
  }

  const { ready, rows: every } = await get<{ ready: boolean; rows: Due[] }>('dues');
  const find = q?.toLowerCase();
  const rows = every.filter((r) => (list !== 'today' || (r.pay_on != null && r.pay_on <= today)) && (!from || r.since >= from) && (!to || r.since <= to) && (!find || [r.name, r.phone, r.place, String(r.id)].some((x) => x?.toLowerCase().includes(find))));
  if (list === 'today') rows.sort((x, y) => (x.pay_on! < y.pay_on! ? -1 : 1));
  return (
    <div className="stack"><ListHead title={tr(LISTS[list])} sub={list === 'today' ? tr('Customers who promised to pay by {d}.', { d: day(today) }) : tr('Every customer who still owes money.')} tabs={tabs}>{button}</ListHead>
      <Finder q={q} search={tr('Name, phone, place or customer no')} from={list === 'all' ? from ?? null : undefined} to={list === 'all' ? to ?? null : undefined} keep={{ show: list === 'all' ? undefined : list }} reset={q || from || to ? link('/dues', { show: list === 'all' ? undefined : list }) : undefined} />
      <dl className="figures"><div><dt>{list === 'today' ? tr('Should come in') : tr('Total due')}</dt><dd className="bad">{tk(rows.reduce((a, r) => a + r.due, 0))}</dd></div><div><dt>{tr('Customers')}</dt><dd>{num(rows.length)}</dd></div><div><dt>{tr('Bricks they still get')}</dt><dd>{num(rows.reduce((a, r) => a + r.waiting, 0))}</dd></div></dl>
      {!ready && rows.length > 0 && <p className="notice noprint">{tr('The SMS service is not connected yet. “Text from this phone” opens your phone’s message app with the text ready.')}</p>}
      <DueList key={`${list}${q}${from}${to}`} rows={rows} ready={ready && office} office={office} people={people} today={today} empty={q ? tr('Nothing matches this search.') : list === 'today' ? tr('Nobody promised to pay by today.') : tr('No customer owes money.')} /></div>
  );
}
