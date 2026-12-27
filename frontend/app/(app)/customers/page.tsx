import Link from 'next/link';
import { UserPlus } from 'lucide-react';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { link, number, word, type Search } from '@/lib/list';
import { latinDigits } from '@/lib/format';
import { Popup } from '@/components/Window';
import { ActionForm } from '@/components/ActionForm';
import { CustomerForm } from '@/components/CustomerForm';
import { Finder, ListHead, Pager } from '@/components/Lists';
import { savePromise } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Customers') });
type Row = { id: number; name: string; phone: string | null; place: string | null; terms: string | null; pay_on: string | null; due_note: string | null; qty: number; delivered: number; total: number; paid: number; prev: number; advance: number };
const SORT = { new: 'Newest first', name: 'By name', due: 'Most money due', bricks: 'Most bricks to deliver' } as const;
export default async function Customers({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk, day, digits } = await ui();
  const user = await requireUser('people'), office = user.role !== 'employee', collect = office && user.access.includes('dues');
  const sp = await searchParams, q = word(sp.q), sort = (Object.keys(SORT) as (keyof typeof SORT)[]).find((k) => k === sp.sort) ?? 'new';
  const { rows: every, today } = await get<{ rows: Row[]; today: string }>('customers');
  const find = q && latinDigits(q).toLowerCase(), due = (r: Row) => Math.round((r.total - r.paid) * 100) / 100, left = (r: Row) => r.qty - r.delivered;
  const rows = every.filter((r) => !find || String(r.id) === find || [r.name, r.place, r.phone].some((x) => x?.toLowerCase().includes(q!.toLowerCase()) || latinDigits(x ?? '').toLowerCase().includes(find)));
  if (sort === 'name') rows.sort((a, b) => a.name.localeCompare(b.name)); else if (sort === 'due') rows.sort((a, b) => due(b) - due(a)); else if (sort === 'bricks') rows.sort((a, b) => left(b) - left(a));
  const pages = Math.max(1, Math.ceil(rows.length / 10)), page = Math.min(pages, Math.max(1, Number(number(sp.page)) || 1));
  const box = (list: [string, React.ReactNode, string?][]) => <dl>{list.map(([k, v, c]) => <div key={k} className={c}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
  return (
    <div className="stack"><ListHead title={tr('Customers')} sub={tr('What each customer bought, received and still owes.')}>{office && <Popup label={tr('New customer')} icon={<UserPlus size={18} aria-hidden />}><CustomerForm /></Popup>}</ListHead>
      <Finder q={q} search={tr('Name, phone, place or customer no')} reset={q || sp.sort ? '/customers' : undefined}><label>{tr('Order')}<select name="sort" defaultValue={sort} key={sort}>{Object.entries(SORT).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label></Finder>
      <dl className="figures"><div><dt>{tr('Customers')}</dt><dd>{num(rows.length)}</dd></div><div><dt>{tr('Money due')}</dt><dd className={rows.some((r) => due(r) > 0) ? 'bad' : ''}>{tk(rows.reduce((a, r) => a + Math.max(0, due(r)), 0))}</dd></div><div><dt>{tr('Still to deliver')}</dt><dd>{num(rows.reduce((a, r) => a + Math.max(0, left(r)), 0))}</dd></div></dl>
      <ul className="customers">{rows.slice(10 * (page - 1), 10 * page).map((r) => { const d = due(r), b = left(r); return (
        <li key={r.id} className="sheet"><div className={`cid ${d > 0 ? 'owes' : ''}`}><b>{digits(r.id)}</b><span>{d > 0 ? tr('Owes money') : tr('Nothing due')}</span></div>
          <div className="cwho"><Link href={`/parties/${r.id}`}>{r.name}</Link><span>{r.place ?? ''}</span>{r.phone && <a href={`tel:${latinDigits(r.phone)}`}>{r.phone}</a>}{r.terms && <span className="small">{r.terms}</span>}</div>
          {box([[tr('Bricks bought'), num(r.qty)], [tr('Delivered'), num(r.delivered)], [tr('Still to deliver'), num(b), b > 0 ? 'warnrow' : '']])}
          {box([[tr('Total value'), tk(r.total)], [tr('Paid'), tk(r.paid)], [tr('Due'), tk(Math.max(0, d)), d > 0 ? 'badrow' : ''], ...(r.advance > 0 ? [[tr('Advance'), tk(r.advance)] as [string, React.ReactNode]] : [])])}
          <div className="cdate">{box([[tr('Will pay on'), r.pay_on ? <span className={r.pay_on < today && d > 0 ? 'late' : ''}>{day(r.pay_on)}</span> : '–'], [tr('Note'), r.due_note ?? '–']])}
            {office && <span className="acts noprint">{collect && d > 0 && <Link className="chip" href={`/dues/collect?party=${r.id}`}>{tr('Collect')}</Link>}<Popup label={tr('Edit')} title={tr('Edit {name}', { name: r.name })} look="link plain"><CustomerForm row={r} /></Popup><Popup label={tr('Set date')} title={r.name} look="link plain"><ActionForm action={savePromise} submit={tr('Save date')}><input type="hidden" name="party_id" value={r.id} /><div className="fields"><label className="wide">{tr('Will pay on')}<input type="date" name="pay_on" defaultValue={r.pay_on ?? ''} /></label><label className="wide">{tr('Note')}<input name="due_note" defaultValue={r.due_note ?? ''} maxLength={300} /></label></div></ActionForm></Popup></span>}</div></li>); })}</ul>
      {!rows.length && <p className="sheet empty">{q ? tr('Nothing matches this search.') : tr('No customers yet. Add the first one with New customer.')}</p>}
      <Pager page={page} pages={pages} n={rows.length} href={(p) => link('/customers', { q, sort: sort === 'new' ? undefined : sort, page: p })} /></div>
  );
}
