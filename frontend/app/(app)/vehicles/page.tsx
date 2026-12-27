import { Minus, Plus, Truck } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { addDays, todayDhaka } from '@/lib/format';
import { date, link, number, type Search } from '@/lib/list';
import { Popup } from '@/components/Window';
import { Cards } from '@/components/Cards';
import { Finder, ListHead, Pager } from '@/components/Lists';
import { Delete } from '@/components/Delete';
import { VehicleEntryForm, VehicleForm, type Vehicle, type VehicleEntry } from '@/components/VehicleForms';
import { deleteVehicle, deleteVehicleEntry } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Vehicle accounts') });
type Row = VehicleEntry & { sale_id: number | null; no: string | null; delivery_id: number | null; vehicle: string | null; by: string | null };
type Data = { total: { income: number; expense: number; took: number; gave: number }; balance: number; vehicles: (Vehicle & { income: number; expense: number; trips: number })[]; rows: Row[] };
const KINDS: Record<string, [string, string]> = { income: ['Income', 'good'], expense: ['Cost', 'bad'], took: ['Owner took money', 'warn'], gave: ['Owner gave money', 'info'] };
const SIZE = 25;
export default async function Vehicles({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk, day, challan } = await ui();
  const user = await requireUser('vehicles'), office = user.role !== 'employee', today = todayDhaka();
  const sp = await searchParams, from = date(sp.from), to = date(sp.to), v = number(sp.v);
  const { total, balance, vehicles, rows } = await get<Data>('vehicles', { from, to, vehicle: v });
  const spans: [string, string | undefined][] = [['All', undefined], ['Today', today], ['Last 7 days', addDays(today, -6)], ['Last 15 days', addDays(today, -14)], ['This month', `${today.slice(0, 8)}01`]];
  const one = vehicles.find((x) => String(x.id) === v), cash = total.income - total.expense;
  const pages = Math.max(1, Math.ceil(rows.length / SIZE)), page = Math.min(pages, Math.max(1, Number(number(sp.page) ?? 1)));
  const form = { vehicles: vehicles.map(({ id, name, driver, phone, active }) => ({ id, name, driver, phone, active })), vehicle: one?.id, today };
  const money = (n: number) => <span className={n < 0 ? 'bad' : ''}>{tk(n)}</span>;
  return (
    <div className="stack"><ListHead title={tr('Vehicle accounts')} sub={from || to ? [day(from), day(to)].filter(Boolean).join(' – ') : tr('What your own vehicles earn and cost. This is separate from the cash book.')} tabs={spans.map(([label, a]) => [link('/vehicles', { from: a, to: a && today, v }), tr(label), from === a && to === (a && today)])}>
      {office && <Popup label={tr('New vehicle')} look="btn soft" icon={<Truck size={18} aria-hidden />}><VehicleForm /></Popup>}
      {office && vehicles.length > 0 && <Popup label={tr('New cost')} look="btn soft" icon={<Minus size={18} aria-hidden />}><VehicleEntryForm {...form} kind="expense" /></Popup>}
      {office && vehicles.length > 0 && <Popup label={tr('New income')} icon={<Plus size={18} aria-hidden />}><VehicleEntryForm {...form} /></Popup>}</ListHead>
      <Finder from={from ?? null} to={to ?? null} keep={{ v }} reset={from || to || v ? '/vehicles' : undefined} />
      <dl className="figures"><div><dt>{tr('Total income')}</dt><dd className="good">{tk(total.income)}</dd></div><div><dt>{tr('Total cost')}</dt><dd className="bad">{tk(total.expense)}</dd></div><div><dt>{tr('Income minus cost')}</dt><dd>{money(cash)}</dd></div><div><dt>{tr('Owner took')}</dt><dd>{tk(total.took)}</dd></div><div><dt>{tr('Owner gave')}</dt><dd>{tk(total.gave)}</dd></div><div><dt>{tr('Vehicle cash now')}</dt><dd>{money(balance)}<span className="sub">{to && to < today ? tr('on {d}', { d: day(to) }) : ''}</span></dd></div></dl>
      <section className="sheet"><h2>{tr('Income by vehicle')}</h2><Cards><thead><tr><th>{tr('Vehicle')}</th><th>{tr('Driver')}</th><th className="num">{tr('Times earned')}</th><th className="num">{tr('Income')}</th><th className="num">{tr('Cost')}</th><th className="num">{tr('Profit')}</th>{office && <th className="noprint" />}</tr></thead>
        <tbody>{vehicles.map((x) => <tr key={x.id}><td><Link href={link('/vehicles', { from, to, v: x.id })}>{x.name}</Link>{!x.active && <span className="sub">{tr('not in use')}</span>}</td><td>{x.driver}<span className="sub">{x.phone}</span></td><td className="num">{num(x.trips)}</td><td className="num">{tk(x.income)}</td><td className="num">{tk(x.expense)}</td><td className="num strong">{money(x.income - x.expense)}</td>
          {office && <td className="noprint"><span className="acts"><Popup label={tr('Edit')} title={tr('Edit vehicle')} look="link plain"><VehicleForm row={x} /></Popup><Delete action={deleteVehicle} id={x.id} what={x.name} /></span></td>}</tr>)}
          {!vehicles.length && <tr><td colSpan={7} className="empty">{tr('No vehicles yet. Add your first with “New vehicle”.')}</td></tr>}</tbody></Cards></section>
      <section className="sheet"><div className="head" style={{ marginBottom: 12 }}><h2>{one ? tr('Khata of {name}', { name: one.name }) : tr('All income and costs')}</h2>{one && <Link className="chip" href={link('/vehicles', { from, to })}>{tr('All vehicles')}</Link>}</div><Cards><thead><tr><th>{tr('Date')}</th><th>{tr('Type')}</th><th>{tr('Vehicle')}</th><th>{tr('Details')}</th><th className="num">{tr('Amount')}</th><th>{tr('User')}</th>{office && <th className="noprint" />}</tr></thead>
        <tbody>{rows.slice((page - 1) * SIZE, page * SIZE).map((r) => <tr key={r.id ?? `d${r.delivery_id}`}><td>{day(r.date)}</td><td><span className={`badge ${KINDS[r.kind]?.[1] ?? ''}`}>{tr(KINDS[r.kind]?.[0] ?? r.kind)}</span></td><td>{r.vehicle}</td><td>{r.details}{r.no && <span className="sub">{tr('Delivery')}, {user.access.includes('deliveries') ? <Link href={`/deliveries/${r.delivery_id}`}>{challan(r.no)}</Link> : challan(r.no)}</span>}</td><td className="num strong">{tk(r.amount)}</td><td>{r.by}</td>
          {office && <td className="noprint">{r.id && <span className="acts"><Popup label={tr('Edit')} title={tr('Edit record')} look="link plain"><VehicleEntryForm {...form} row={{ id: r.id, vehicle_id: r.vehicle_id, date: r.date, kind: r.kind, amount: r.amount, details: r.details }} /></Popup><Delete action={deleteVehicleEntry} id={r.id} what={`${[r.vehicle, tk(r.amount)].filter(Boolean).join(', ')}`} /></span>}</td>}</tr>)}
          {!rows.length && <tr><td colSpan={7} className="empty">{tr('Nothing recorded yet.')}</td></tr>}</tbody></Cards>
        {rows.length > 0 && <Pager page={page} pages={pages} n={rows.length} href={(p) => link('/vehicles', { from, to, v, page: p })} />}</section>
      <p className="muted small">{tr('A delivery with a fare counts here by itself, when the vehicle written on it is in this list.')}</p>
    </div>
  );
}
