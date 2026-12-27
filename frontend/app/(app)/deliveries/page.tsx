import { Plus } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { date, link, word, type Search } from '@/lib/list';
import { Cards } from '@/components/Cards';
import { Finder, ListHead } from '@/components/Lists';
import { Delete } from '@/components/Delete';
import { Popup } from '@/components/Window';
import { ActionForm } from '@/components/ActionForm';
import type { DeliveryRow, Wait } from '@/components/DeliveryForm';
import { deleteDelivery, planDelivery } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Deliveries') });
const LISTS = { done: 'Today’s deliveries', today: 'To deliver today', pending: 'Pending deliveries' } as const;
export default async function Deliveries({ searchParams }: { searchParams: Search }) {
  const { tr, digits, num, tk, day, time } = await ui();
  const user = await requireUser('deliveries'), office = user.role !== 'employee', sales = user.access.includes('sales');
  const sp = await searchParams, list = sp.show === 'today' || sp.show === 'pending' ? sp.show : 'done', today = todayDhaka();
  const q = word(sp.q), from = date(sp.from), to = date(sp.to);
  const no = (id: number, n: string) => (sales ? <Link href={`/sales/${id}`}>{n}</Link> : n);
  const place = (r: { address: string | null; area: string | null }) => [r.address, r.area].filter(Boolean).join(', ');
  const tabs = (Object.keys(LISTS) as (keyof typeof LISTS)[]).map((k) => [link('/deliveries', { show: k === 'done' ? undefined : k }), tr(LISTS[k]), k === list] as [string, string, boolean]);
  const button = <Link className="btn" href="/deliveries/new"><Plus size={18} aria-hidden />{tr('New delivery')}</Link>;

  if (list === 'done') {
    const a = from ?? today, b = to && to >= a ? to : a;
    const { rows } = await get<{ rows: (DeliveryRow & { bought: number; left: number })[] }>('deliveries/done', { from: a, to: b });
    const byType: Record<string, number> = {};
    rows.forEach((r) => r.items.forEach((i) => { byType[i.type] = (byType[i.type] ?? 0) + i.qty; }));
    const total = Object.values(byType).reduce((x, y) => x + y, 0), fare = rows.reduce((x, r) => x + (r.fare ?? 0), 0);
    return (
      <div className="stack"><ListHead title={a === today && b === today ? tr('Today’s deliveries') : tr('Deliveries')} sub={a === b ? day(a, true) : `${day(a)} – ${day(b)}`} tabs={tabs}>{button}</ListHead>
        <Finder from={a} to={b} reset={from || to ? '/deliveries' : undefined} />
        <dl className="figures"><div><dt>{tr('Deliveries')}</dt><dd>{num(rows.length)}</dd></div><div><dt>{tr('Bricks delivered')}</dt><dd>{num(total)}</dd></div>{Object.entries(byType).map(([t, n]) => <div key={t}><dt>{tr(t)}</dt><dd>{num(n)}</dd></div>)}{fare > 0 && <div><dt>{tr('Vehicle fare')}</dt><dd>{tk(fare)}</dd></div>}</dl>
        <div className="sheet"><Cards><thead><tr><th>{tr('Delivery no')}</th><th>{tr('Challan')}</th><th>{tr('Customer')}</th><th>{tr('Brick')}</th><th className="num">{tr('Delivered')}</th><th className="num">{tr('Bought')}</th><th className="num">{tr('Left')}</th><th>{tr('Driver')}</th><th>{tr('Time')}</th><th className="noprint" /></tr></thead>
          <tbody>{rows.map((d) => <tr key={d.id}><td><Link href={`/deliveries/${d.id}`}>{digits(d.id)}</Link>{a !== b && <span className="sub">{day(d.date)}</span>}</td><td>{no(d.sale_id, d.no)}<span className="sub">{day(d.sale_date)}</span></td><td>{d.customer}<span className="sub">{[d.phone, place(d)].filter(Boolean).join(', ')}</span></td>
            <td>{d.items.map((i) => <span className="line" key={i.type}>{tr(i.type)}</span>)}</td><td className="num strong">{d.items.map((i) => <span className="line" key={i.type}>{num(i.qty)}</span>)}</td><td className="num">{num(d.bought)}</td><td className="num">{d.left > 0 ? num(d.left) : <span className="tick">✓</span>}</td>
            <td>{d.driver || d.vehicle}<span className="sub">{[d.driver && d.vehicle, d.driver_phone].filter(Boolean).join(', ')}</span></td><td>{d.at?.slice(0, 10) === d.date ? time(d.at) : ''}</td><td className="noprint">{office && <Delete action={deleteDelivery} id={d.id} what={tr('this delivery')} />}</td></tr>)}
            {!rows.length && <tr><td colSpan={10} className="empty">{tr('Nothing was delivered on these dates.')}</td></tr>}</tbody></Cards></div></div>
    );
  }

  const { rows } = await get<{ rows: Wait[] }>('deliveries/pending', { q, from, to, by: list === 'today' ? today : undefined });
  const left = rows.reduce((x, r) => x + r.types.reduce((y, t) => y + t.left, 0), 0), due = rows.reduce((x, r) => x + Math.max(0, r.due ?? 0), 0);
  return (
    <div className="stack"><ListHead title={tr(LISTS[list])} sub={list === 'today' ? tr('Challans planned for {d} or earlier.', { d: day(today) }) : undefined} tabs={tabs}>{button}</ListHead>
      <Finder q={q} search={tr('Challan no, name, phone or address')} from={list === 'pending' ? from ?? null : undefined} to={list === 'pending' ? to ?? null : undefined} keep={{ show: list }} reset={q || from || to ? `/deliveries?show=${list}` : undefined} />
      <dl className="figures"><div><dt>{tr('Challans')}</dt><dd>{num(rows.length)}</dd></div><div><dt>{tr('Still to deliver')}</dt><dd>{num(left)}</dd></div>{office && <div><dt>{tr('Money due on them')}</dt><dd className={due > 0 ? 'bad' : ''}>{tk(due)}</dd></div>}</dl>
      <div className="sheet"><Cards><thead><tr><th>{tr('Challan')}</th><th>{tr('Customer')}</th><th>{tr('Brick')}</th><th className="num">{tr('Bought')}</th><th className="num">{tr('Delivered')}</th><th className="num">{tr('Left')}</th><th className="num">{tr('Total left')}</th>{office && <th className="num">{tr('Money due')}</th>}<th>{tr('Delivery date')}</th><th className="noprint" /></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{no(r.id, r.no)}<span className="sub">{day(r.date)}</span></td><td>{r.customer}<span className="sub">{[r.phone, place(r)].filter(Boolean).join(', ')}</span>{r.note && <span className="sub">{r.note}</span>}</td>
          <td>{r.types.map((t) => <span className="line" key={t.type}>{tr(t.type)}</span>)}</td><td className="num">{r.types.map((t) => <span className="line" key={t.type}>{num(t.qty)}</span>)}</td><td className="num">{r.types.map((t) => <span className="line" key={t.type}>{num(t.delivered)}</span>)}</td><td className="num">{r.types.map((t) => <span className="line" key={t.type}>{t.left > 0 ? num(t.left) : <span className="tick">✓</span>}</span>)}</td>
          <td className="num strong">{num(r.types.reduce((x, t) => x + Math.max(0, t.left), 0))}</td>{office && <td className={`num ${(r.due ?? 0) > 0 ? 'bad' : ''}`}>{num(Math.max(0, r.due ?? 0))}</td>}
          <td>{r.deliver_on ? <span className={r.deliver_on < today ? 'late' : ''}>{day(r.deliver_on)}</span> : <span className="muted">{tr('Not set')}</span>}</td>
          <td className="noprint"><span className="acts"><Link className="chip" href={`/deliveries/new?sale=${r.id}`}>{tr('Deliver')}</Link>{office && <Popup label={tr('Set date')} title={tr('Delivery date of challan {n}', { n: r.no })} look="link plain"><ActionForm action={planDelivery} submit={tr('Save date')}><input type="hidden" name="sale_id" value={r.id} /><div className="fields"><label className="wide">{tr('Delivery date')}<input type="date" name="deliver_on" defaultValue={r.deliver_on ?? ''} /></label></div></ActionForm></Popup>}</span></td></tr>)}
          {!rows.length && <tr><td colSpan={10} className="empty">{q ? tr('Nothing matches this search.') : list === 'today' ? tr('No delivery is planned for today. Set a delivery date in Pending deliveries.') : tr('Every sold brick is delivered.')}</td></tr>}</tbody></Cards></div></div>
  );
}
