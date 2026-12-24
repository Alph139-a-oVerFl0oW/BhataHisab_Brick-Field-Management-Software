import { ui } from '@/lib/ui';
import { get, getFormData, getSettings, requireUser, type Stock } from '@/lib/api';
import { STAGES, type Stage } from '@/lib/constants';
import { todayDhaka } from '@/lib/format';
import { ActionForm } from '@/components/ActionForm';
import { Delete } from '@/components/Delete';
import { deleteProduction, saveProduction } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Production & stock') });
export default async function Production() {
  const { tr, num, day } = await ui();
  const user = await requireUser('production'), office = user.role !== 'employee', edit = true;
  const [{ stock, rows, weeks, rounds }, co, options] = await Promise.all([
    get<{ stock: Stock; rows: { id: number; date: string; stage: Stage; qty: number; brick_type: string | null; party: string | null; round: string | null; note: string | null }[]; rounds: { id: number; name: string }[]; weeks: { w: string; made: number; loaded: number; burned: number; unloaded: number; lost: number }[] }>('production'), getSettings(), getFormData(),
  ]);
  return (
    <div className="stack">
      <div className="head"><h1>{tr('Production & stock')}</h1></div>
      <dl className="figures"><div><dt>{tr('Raw bricks')}</dt><dd className={stock.raw < 0 ? 'bad' : ''}>{num(stock.raw)}</dd></div><div><dt>{tr('In the kiln')}</dt><dd className={stock.kiln < 0 ? 'bad' : ''}>{num(stock.kiln)}</dd></div><div><dt>{tr('Finished bricks in the field')}</dt><dd className={stock.ready < 0 ? 'bad' : ''}>{num(stock.ready)}</dd></div><div><dt>{tr('Waiting for delivery')}</dt><dd>{num(stock.waiting)}</dd></div></dl>
      <div className={edit ? 'side-form' : ''}>
        <div className="stack">
          <section className="sheet scroll"><h2>{tr('Finished stock by brick')}</h2><table><thead><tr><th>{tr('Brick')}</th><th className="num">{tr('Unloaded')}</th><th className="num">{tr('Broken')}</th><th className="num">{tr('Delivered')}</th><th className="num">{tr('In the field')}</th><th className="num">{tr('Sold, not delivered')}</th></tr></thead><tbody>{stock.types.map((t) => <tr key={t.type}><td>{tr(t.type)}</td><td className="num">{num(t.unloaded)}</td><td className="num">{num(t.broken)}</td><td className="num">{num(t.delivered)}</td><td className={`num strong ${t.ready < 0 ? 'bad' : ''}`}>{num(t.ready)}</td><td className="num">{num(t.waiting)}</td></tr>)}{!stock.types.length && <tr><td colSpan={6} className="empty">{tr('Nothing unloaded yet.')}</td></tr>}</tbody></table></section>
          <section className="sheet scroll"><h2>{tr('By week')}</h2><p className="muted small">{tr('Weeks start on Saturday. A season total typed on one day counts in that week.')}</p><table><thead><tr><th>{tr('Week from')}</th><th className="num">{tr('Made')}</th><th className="num">{tr('Loaded')}</th><th className="num">{tr('Burned')}</th><th className="num">{tr('Unloaded')}</th><th className="num">{tr('Lost')}</th></tr></thead><tbody>{weeks.map((w) => <tr key={w.w}><td>{day(w.w)}</td><td className="num">{num(w.made)}</td><td className="num">{num(w.loaded)}</td><td className="num">{num(w.burned)}</td><td className="num">{num(w.unloaded)}</td><td className="num">{num(w.lost)}</td></tr>)}{!weeks.length && <tr><td colSpan={6} className="empty">{tr('No production recorded yet.')}</td></tr>}</tbody></table></section>
          <section className="sheet scroll"><h2>{tr('All records')}</h2><table><thead><tr><th>{tr('Date')}</th><th>{tr('Work')}</th><th className="num">{tr('Bricks')}</th>{office && <th />}</tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{day(r.date)}</td><td>{tr(STAGES[r.stage])}{r.brick_type && `, ${tr(r.brick_type)}`}<span className="sub">{[r.round, r.party, r.note && tr(r.note)].filter(Boolean).join(', ')}</span></td><td className="num">{num(r.qty)}</td>{office && <td className="num"><Delete action={deleteProduction} id={r.id} what={tr('this record')} /></td>}</tr>)}</tbody></table></section>
        </div>
        {edit && <section className="sheet"><h2>{tr('Add production')}</h2><ActionForm action={saveProduction} submit={tr('Save production')}><div className="fields">
          <label>{tr('Date')}<input type="date" name="date" required defaultValue={todayDhaka()} /></label><label>{tr('Bricks (pcs)')}<input name="qty" required inputMode="numeric" /></label>
          <label className="wide">{tr('Work')}<select name="stage">{Object.entries(STAGES).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label>
          <label className="wide">{tr('Brick type')}{' '}<span className="hint">{tr('for unloaded or broken')}</span><select name="brick_type"><option value="">{tr('Not graded')}</option>{co.brickTypes.map((t: string) => <option key={t} value={t}>{tr(t)}</option>)}</select></label>
          <label className="wide">{tr('Round')}<select name="round_id" defaultValue={rounds[0]?.id ?? ''}><option value="">{tr('No round')}</option>{rounds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <label className="wide">{tr('Team')}<input name="party" list="teams" autoComplete="off" /><datalist id="teams">{options.parties.filter((p) => ['majee', 'load', 'unload', 'fire'].includes(p.type)).map((p) => <option key={p.label} value={p.label} />)}</datalist></label>
          <label className="wide">{tr('Note')}<input name="note" /></label></div></ActionForm></section>}
      </div>
    </div>
  );
}
