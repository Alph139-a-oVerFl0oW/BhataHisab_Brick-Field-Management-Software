import { PackagePlus } from 'lucide-react';
import { ui } from '@/lib/ui';
import { get, getSettings, requireUser, type Stock } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { Popup } from '@/components/Window';
import { Cards } from '@/components/Cards';
import { ListHead } from '@/components/Lists';
import { Delete } from '@/components/Delete';
import { StockForm } from '@/components/UnloadForm';
import { deleteStockChange } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Stock khata') });
type Change = { id: number; date: string; brick_type: string | null; qty: number; reason: string; at: string; by: string | null };
const ADLA = /^(adla|adhla|আধলা)$/i;
export default async function StockPage() {
  const { tr, num, tk, day } = await ui();
  const office = (await requireUser('production')).role !== 'employee';
  const [{ stock: s, rates, rows }, co] = await Promise.all([get<{ stock: Stock & { ruined: number; loaded: number; unloaded: number; rawChanged: number }; rates: Record<string, number> | null; rows: Change[] }>('stock'), getSettings()]);
  const names = [...new Set([...co.brickTypes, ...s.types.map((t) => t.type)])], of = (n: string) => s.types.find((t) => t.type === n);
  const ready = (n: string) => of(n)?.ready ?? 0, waiting = (n: string) => of(n)?.waiting ?? 0, all = (f: (n: string) => number) => names.reduce((a, n) => a + f(n), 0);
  const worth = (n: string) => Math.max(0, of(n)?.ready ?? 0) * (rates?.[n] ?? 0) / 1000;
  const adla = s.types.filter((t) => ADLA.test(t.type)), sum = (f: (t: (typeof adla)[number]) => number) => adla.reduce((a, t) => a + f(t), 0);
  const cell = (n: number) => <span className={n < 0 ? 'bad' : ''}>{num(n)}</span>;
  const card = (title: string, note: string, list: [string, number, boolean?][]) => <section className="sheet"><h2>{title}</h2><p className="muted small">{note}</p><table className="sums"><tbody>{list.map(([k, n, big]) => <tr key={k} className={big ? 'strong' : ''}><td>{k}</td><td className="num">{cell(n)}</td></tr>)}</tbody></table></section>;
  return (
    <div className="stack"><ListHead title={tr('Stock khata')} sub={tr('What is in the field today, {d}.', { d: day(todayDhaka()) })}>{office && <Popup label={tr('Update stock')} sub={tr('For a new count, or bricks that came or went without a challan.')} icon={<PackagePlus size={18} aria-hidden />}><StockForm types={names} today={todayDhaka()} /></Popup>}</ListHead>
      <section className="sheet"><h2>{tr('Stock by brick')}</h2><div className="scroll"><table><thead><tr><th>{tr('Brick')}</th><th className="num">{tr('In the field now')}</th><th className="num">{tr('Sold, still to deliver')}</th><th className="num">{tr('Free to sell')}</th>{rates && <th className="num">{tr('Stock value')}</th>}</tr></thead>
        <tbody>{names.map((n) => <tr key={n}><td>{tr(n)}</td><td className="num strong">{cell(ready(n))}</td><td className="num">{cell(waiting(n))}</td><td className="num">{cell(ready(n) - waiting(n))}</td>{rates && <td className="num">{rates[n] ? tk(Math.round(worth(n))) : <span className="muted">–</span>}</td>}</tr>)}</tbody>
        <tfoot><tr><td>{tr('Total')}</td><td className="num">{cell(all(ready))}</td><td className="num">{cell(all(waiting))}</td><td className="num">{cell(all(ready) - all(waiting))}</td>{rates && <td className="num">{tk(Math.round(all(worth)))}</td>}</tr></tfoot></table></div>{rates && <p className="muted small" style={{ marginTop: 10 }}>{tr('Stock value')}: {tr('at your average selling rate')}</p>}</section>
      <div className="two">
        {card(tr('Adla stock'), tr('Loaded minus unloaded also holds the bricks still in the kiln, until the round is fully unloaded.'), [[tr('Loaded minus unloaded'), s.kiln], [tr('Unloaded as adla'), sum((t) => t.unloaded)], [tr('Adla delivered'), sum((t) => t.delivered)], [tr('Adla left'), s.kiln + sum((t) => t.ready), true]])}
        {card(tr('Raw brick stock'), tr('Raw bricks made and not loaded yet.'), [[tr('Made'), s.made], [tr('Ruined (rain etc.)'), s.ruined], [tr('Loaded into kiln'), s.loaded], ...(s.rawChanged ? [[tr('Changed by hand'), s.rawChanged] as [string, number]] : []), [tr('Raw bricks left'), s.raw, true]])}
      </div>
      <section className="sheet"><h2>{tr('Stock update history')}</h2><Cards><thead><tr><th>{tr('Date')}</th><th>{tr('Details')}</th><th>{tr('Brick')}</th><th className="num">{tr('Stock')} +</th><th className="num">{tr('Stock')} −</th><th>{tr('User')}</th>{office && <th className="noprint" />}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{day(r.date)}</td><td>{r.reason}</td><td>{r.brick_type ? tr(r.brick_type) : tr('Raw bricks')}</td><td className="num good strong">{r.qty > 0 ? num(r.qty) : ''}</td><td className="num bad strong">{r.qty < 0 ? num(-r.qty) : ''}</td><td>{r.by}</td>{office && <td className="noprint"><Delete action={deleteStockChange} id={r.id} what={r.reason} /></td>}</tr>)}
          {!rows.length && <tr><td colSpan={7} className="empty">{tr('No stock was changed by hand yet.')}</td></tr>}</tbody></Cards></section>
    </div>
  );
}
