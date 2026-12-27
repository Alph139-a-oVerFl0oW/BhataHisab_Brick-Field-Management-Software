import { Plus } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { date, link, word, type Search } from '@/lib/list';
import { Cards } from '@/components/Cards';
import { Finder, ListHead } from '@/components/Lists';
import { ActionForm } from '@/components/ActionForm';
import { deletePayment } from '@/app/actions';
import { PAY_TYPES } from '@/lib/constants';

export const generateMetadata = async () => ({ title: (await ui()).tr('Payment khata') });
export type PayRow = { entry_id: number | null; bill_id: number | null; date: string; party_id: number; party: string; party_type: string; category: string; cname: string; text: string; pay_type: string | null; qty: number | null; unit: string | null; rate: number | null; gross: number | null; deduction: number | null; billed: number | null; payment: number; account: string; docs: { id: number; name: string }[] };
export type PayList = { from: string; to: string; rows: PayRow[]; total: number; lock: string | null; balances: Record<string, number> };
export default async function Payments({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk, day } = await ui();
  const user = await requireUser('cash'), office = user.role !== 'employee', people = user.access.includes('people');
  const sp = await searchParams, q = word(sp.q), today = todayDhaka(), a = date(sp.from) ?? today, b = date(sp.to) ?? a;
  const { rows, total, lock, balances } = await get<PayList>('payments', { q, from: a, to: b });
  const sum = (f: (r: PayRow) => number) => rows.reduce((x, r) => x + f(r), 0), who = [...new Set(rows.map((r) => r.party_id))];
  return (
    <div className="stack"><ListHead title={tr('Payment khata')} sub={a === b ? day(a, true) : `${day(a)} – ${day(b)}`}>{office && <Link className="btn" href={link('/payments/new', { date: a === today ? undefined : a })}><Plus size={18} aria-hidden />{tr('New payment')}</Link>}</ListHead>
      <Finder q={q} search={tr('Name, details or category')} from={a} to={b} reset={q || sp.from || sp.to ? '/payments' : undefined} />
      <dl className="figures"><div><dt>{tr('Total payment')}</dt><dd>{tk(total)}</dd></div><div><dt>{tr('Total bill')}</dt><dd>{tk(sum((r) => r.billed ?? 0))}</dd></div><div><dt>{tr('Deduction')}</dt><dd>{tk(sum((r) => r.deduction ?? 0))}</dd></div><div><dt>{tr('People')}</dt><dd>{num(who.length)}</dd></div></dl>
      <div className="sheet"><Cards><thead><tr>{a !== b && <th>{tr('Date')}</th>}<th>{tr('Ledger')}</th><th>{tr('Details')}</th><th className="num">{tr('Quantity')}</th><th className="num">{tr('Rate')}</th><th className="num">{tr('Total bill')}</th><th className="num">{tr('Deduction')}</th><th className="num">{tr('Payment')}</th><th className="num">{tr('Less or more')}</th><th>{tr('Document')}</th><th className="noprint" /></tr></thead>
        <tbody>{rows.map((r) => { const gap = r.billed == null ? null : Math.round((r.payment - r.billed) * 100) / 100, locked = lock != null && r.date <= lock && r.entry_id != null; return (
          <tr key={`${r.entry_id}-${r.bill_id}`}>{a !== b && <td>{day(r.date)}</td>}<td>{people ? <Link href={`/parties/${r.party_id}`}>{r.party}</Link> : r.party}<span className="sub">{tr(r.cname)}</span></td>
            <td>{r.text}<span className="sub">{[r.pay_type && r.pay_type !== 'bill' && tr(PAY_TYPES[r.pay_type as keyof typeof PAY_TYPES]), r.account === 'direct' && tr('outside the cash book')].filter(Boolean).join(', ')}</span></td>
            <td className="num">{r.qty ? `${num(r.qty)} ${tr(r.unit ?? '')}` : ''}</td><td className="num">{num(r.rate)}</td><td className="num">{num(r.gross)}</td><td className="num">{num(r.deduction)}</td><td className="num strong">{num(r.payment || null)}</td>
            <td className="num">{gap === null ? '' : gap === 0 ? <span className="tick">✓</span> : <span className={gap < 0 ? 'bad' : ''}>{gap < 0 ? tr('{a} less', { a: num(-gap) }) : tr('{a} more', { a: num(gap) })}</span>}</td>
            <td>{r.docs.map((d, k) => <a key={d.id} className="line" href={`/api/document/${d.id}`} target="_blank" rel="noopener">{r.docs.length > 1 ? tr('Open {n}', { n: num(k + 1) }) : tr('Open')}</a>)}</td>
            <td className="noprint">{office && !locked && <span className="acts"><Link className="chip" href={link('/payments/new', { entry: r.entry_id, bill: r.bill_id, date: r.date })}>{tr('Edit')}</Link><ActionForm action={deletePayment} submit={tr('Delete')} link confirm={tr('Delete {what}? This can’t be undone.', { what: `${r.party}, ${tk(r.payment || r.billed)}` })}><input type="hidden" name="entry_id" value={r.entry_id ?? ''} /><input type="hidden" name="bill_id" value={r.bill_id ?? ''} /></ActionForm></span>}</td></tr>); })}
          {!rows.length && <tr><td colSpan={11} className="empty">{q ? tr('Nothing matches this search.') : tr('No payment on these dates.')}</td></tr>}</tbody></Cards></div>
      {who.length > 0 && <section className="sheet scroll" style={{ maxWidth: 620 }}><h2>{tr('Report by person')}</h2><table><thead><tr><th>{tr('Ledger')}</th><th className="num">{tr('Payment')}</th><th className="num">{tr('Balance now')}</th></tr></thead><tbody>{who.map((id) => { const v = balances[id] ?? 0; return <tr key={id}><td>{rows.find((r) => r.party_id === id)!.party}</td><td className="num">{num(rows.filter((r) => r.party_id === id).reduce((x, r) => x + r.payment, 0))}</td><td className="num"><span className="strong">{tk(Math.abs(v))}</span>{Math.abs(v) >= 0.01 && <span className="sub">{v > 0 ? tr('you owe') : tr('paid ahead')}</span>}</td></tr>; })}</tbody></table></section>}
    </div>
  );
}
