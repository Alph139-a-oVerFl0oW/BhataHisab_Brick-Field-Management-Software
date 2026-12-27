import { Plus } from 'lucide-react';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { link, number, word, type Search } from '@/lib/list';
import { Popup } from '@/components/Window';
import { Cards } from '@/components/Cards';
import { Finder, ListHead, Pager } from '@/components/Lists';
import { Delete } from '@/components/Delete';
import { FareForm } from '@/components/VehicleForms';
import { deleteFare } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Fare list') });
type Fare = { id: number | null; place: string; area: string | null; fare: number };
const SIZE = 25;
export default async function Fares({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk } = await ui();
  const office = (await requireUser('vehicles')).role !== 'employee';
  const sp = await searchParams, q = word(sp.q), sort = sp.sort === 'low' || sp.sort === 'high' ? sp.sort : undefined;
  let { rows } = await get<{ rows: Fare[] }>('fares');
  if (q) rows = rows.filter((r) => [r.place, r.area].some((x) => x?.toLowerCase().includes(q.toLowerCase())));
  if (sort) rows = rows.toSorted((a, b) => Number(!a.id) - Number(!b.id) || (sort === 'low' ? a.fare - b.fare : b.fare - a.fare));
  const pages = Math.max(1, Math.ceil(rows.length / SIZE)), page = Math.min(pages, Math.max(1, Number(number(sp.page) ?? 1))), first = (page - 1) * SIZE;
  return (
    <div className="stack"><ListHead title={tr('Fare list')} sub={tr('The usual vehicle fare to each place. A new delivery fills it in for you.')}>{office && <Popup label={tr('New place')} icon={<Plus size={18} aria-hidden />}><FareForm /></Popup>}</ListHead>
      <Finder q={q} search={tr('Place or area')} reset={q || sort ? '/fares' : undefined}><label>{tr('Order')}<select name="sort" defaultValue={sort ?? ''} key={sort}><option value="">{tr('By name')}</option><option value="low">{tr('Lowest fare first')}</option><option value="high">{tr('Highest fare first')}</option></select></label></Finder>
      <section className="sheet"><Cards><thead><tr><th>#</th><th>{tr('Address')}</th><th>{tr('Area')}</th><th className="num">{tr('Fare')}</th>{office && <th className="noprint" />}</tr></thead>
        <tbody>{rows.slice(first, first + SIZE).map((r, i) => <tr key={r.id ?? r.place}><td className="muted">{num(first + i + 1)}</td><td className="strong">{r.place}</td><td>{r.area}</td><td className="num strong">{r.id ? tk(r.fare) : <span className="muted">{tr('not set')}</span>}</td>{office && <td className="noprint"><span className="acts"><Popup label={r.id ? tr('Edit') : tr('Set fare')} title={r.id ? tr('Edit fare') : tr('Set fare')} look="link plain"><FareForm row={r} /></Popup>{r.id && <Delete action={deleteFare} id={r.id} what={r.place} />}</span></td>}</tr>)}
          {!rows.length && <tr><td colSpan={5} className="empty">{q ? tr('Nothing found.') : tr('No places yet. Addresses from your challans also appear here.')}</td></tr>}</tbody></Cards>
        {rows.length > 0 && <Pager page={page} pages={pages} n={rows.length} href={(p) => link('/fares', { q, sort, page: p })} />}</section>
    </div>
  );
}
