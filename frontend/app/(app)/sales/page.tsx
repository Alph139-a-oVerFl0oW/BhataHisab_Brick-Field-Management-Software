import { Plus } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { date, link, number, word, type Search } from '@/lib/list';
import { Cards } from '@/components/Cards';
import { Finder, ListHead, Pager } from '@/components/Lists';

export const generateMetadata = async () => ({ title: (await ui()).tr('Challans') });
type Row = { id: number; no: string; date: string; customer: string; phone: string | null; address: string | null; area: string | null; transport: number; discount: number; total: number; deliver_on: string | null; qty: number; delivered: number; paid: number; items: { type: string; qty: number; rate: number }[] };
type Sum = { n: number; qty: number; delivered: number; total: number; paid: number; due: number; transport: number; discount: number };
const LISTS = { today: 'Today’s challans', waiting: 'Advance challans', due: 'With money due', all: 'All challans' } as const;

export default async function Challans({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk, day } = await ui();
  const office = (await requireUser('sales')).role !== 'employee';
  const sp = await searchParams, list = (Object.keys(LISTS) as (keyof typeof LISTS)[]).find((k) => k === sp.show) ?? 'today';
  const q = word(sp.q), from = date(sp.from), to = date(sp.to), today = todayDhaka();
  const { rows, sum, types, page, pages } = await get<{ rows: Row[]; sum: Sum; types: { type: string; qty: number; amount: number }[]; page: number; pages: number }>('challans', { list, q, from: list === 'today' ? from ?? today : from, to, page: number(sp.page) });
  const shown = list === 'today' ? from ?? today : null;
  return (
    <div className="stack">
      <ListHead title={tr(shown && shown !== today ? 'Challans of {d}' : LISTS[list], { d: day(shown) })} sub={shown === today ? day(today, true) : list === 'waiting' ? tr('Sold bricks that are not all delivered yet.') : from || to ? [day(from), day(to)].filter(Boolean).join(' – ') : undefined}
        tabs={(Object.keys(LISTS) as (keyof typeof LISTS)[]).map((k) => [link('/sales', { show: k === 'today' ? undefined : k }), tr(LISTS[k]), k === list])}>{office && <Link className="btn" href="/sales/new"><Plus size={18} aria-hidden />{tr('New challan')}</Link>}</ListHead>
      <Finder q={q} search={tr('Challan no, name, phone or address')} from={shown ?? from ?? null} to={to ?? null} one={list === 'today'} keep={{ show: list === 'today' ? undefined : list }} reset={q || from || to ? link('/sales', { show: list === 'today' ? undefined : list }) : undefined} />
      <dl className="figures"><div><dt>{tr('Challans')}</dt><dd>{num(sum.n)}</dd></div><div><dt>{tr('Bricks')}</dt><dd>{num(sum.qty)}</dd></div>{list === 'waiting' && <div><dt>{tr('Still to deliver')}</dt><dd>{num(sum.qty - sum.delivered)}</dd></div>}<div><dt>{tr('Total')}</dt><dd>{tk(sum.total)}</dd></div><div><dt>{tr('Paid')}</dt><dd>{tk(sum.paid)}</dd></div><div><dt>{tr('Due')}</dt><dd className={sum.due > 0 ? 'bad' : ''}>{tk(sum.due)}</dd></div></dl>
      <div className="sheet"><Cards>
        <thead><tr><th>{tr('Challan')}</th><th>{tr('Customer')}</th><th>{tr('Brick')}</th><th className="num">{tr('Quantity')}</th><th className="num">{tr('Rate per 1,000')}</th><th className="num">{tr('Value')}</th><th className="num">{tr('Discount')}</th><th className="num">{tr('Transport')}</th><th className="num">{tr('Total')}</th><th className="num">{tr('Paid')}</th><th className="num">{tr('Due')}</th></tr></thead>
        <tbody>{rows.map((r) => { const due = Math.round((r.total - r.paid) * 100) / 100, left = r.qty - r.delivered; return (
          <tr key={r.id}><td><Link href={`/sales/${r.id}`}>{r.no}</Link><span className="sub">{day(r.date)}</span></td>
            <td>{r.customer}<span className="sub">{[r.phone, r.address, r.area].filter(Boolean).join(', ')}</span></td>
            <td>{r.items.map((i, k) => <span className="line" key={k}>{tr(i.type)}</span>)}{!r.items.length && <span className="muted">{tr('Not recorded')}</span>}</td>
            <td className="num">{r.items.map((i, k) => <span className="line" key={k}>{num(i.qty)}</span>)}{r.qty > 0 && (left > 0 ? <span className="sub">{tr('{n} to deliver', { n: num(left) })}{r.deliver_on && <><br />{day(r.deliver_on)}</>}</span> : <span className="sub tick">✓ {tr('Delivered')}</span>)}</td>
            <td className="num">{r.items.map((i, k) => <span className="line" key={k}>{num(i.rate)}</span>)}</td><td className="num">{r.items.map((i, k) => <span className="line" key={k}>{num((i.qty / 1000) * i.rate)}</span>)}</td>
            <td className="num">{num(r.discount || null)}</td><td className="num">{num(r.transport || null)}</td><td className="num strong">{num(r.total)}</td><td className="num">{num(r.paid)}</td><td className={`num ${due > 0 ? 'bad strong' : ''}`}>{num(due)}</td></tr>); })}
          {!rows.length && <tr><td colSpan={11} className="empty">{q ? tr('Nothing matches this search.') : list === 'today' ? tr('No challan was written on this day.') : list === 'waiting' ? tr('Every sold brick is delivered.') : list === 'due' ? tr('No customer owes money.') : tr('No challans yet. Write the first one with New challan.')}</td></tr>}</tbody>
      </Cards><Pager page={page} pages={pages} n={sum.n} href={(p) => link('/sales', { show: list === 'today' ? undefined : list, q, from, to, page: p })} /></div>
      {types.length > 0 && <section className="sheet scroll" style={{ maxWidth: 620 }}><h2>{tr('Report by brick')}</h2><table><thead><tr><th>{tr('Brick')}</th><th className="num">{tr('Quantity')}</th><th className="num">{tr('Average rate per 1,000')}</th><th className="num">{tr('Value')}</th></tr></thead>
        <tbody>{types.map((t) => <tr key={t.type}><td>{tr(t.type)}</td><td className="num">{num(t.qty)}</td><td className="num">{num(t.qty ? Math.round((t.amount / t.qty) * 1000) : null)}</td><td className="num">{num(t.amount)}</td></tr>)}</tbody>
        <tfoot><tr><td>{tr('Total')}</td><td className="num">{num(types.reduce((a, t) => a + t.qty, 0))}</td><td /><td className="num">{num(types.reduce((a, t) => a + t.amount, 0))}</td></tr></tfoot></table></section>}
    </div>
  );
}
