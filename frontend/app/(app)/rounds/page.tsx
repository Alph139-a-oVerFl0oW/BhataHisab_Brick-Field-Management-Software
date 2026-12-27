import { Plus } from 'lucide-react';
import { Popup } from '@/components/Window';
import { ui } from '@/lib/ui';
import { get, getSettings, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { ActionForm } from '@/components/ActionForm';
import { Delete } from '@/components/Delete';
import { PrintButton } from '@/components/Print';
import { deleteRound, saveRound } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Kiln rounds') });
type Round = { id: number; name: string | null; start_date: string | null; end_date: string | null; note: string | null; loaded: number; unloaded: number; broken: number; types: Record<string, number>; used: { name: string; unit: string; n: number }[] };
export default async function Rounds() {
  const { tr, num, qty, day } = await ui();
  const office = (await requireUser('rounds')).role !== 'employee';
  const [{ rows }, co] = await Promise.all([get<{ rows: Round[] }>('rounds'), getSettings()]);
  const seen = [...new Set(rows.flatMap((r) => Object.keys(r.types)))];
  const types = [...co.brickTypes.filter((t) => seen.includes(t)), ...seen.filter((t) => !co.brickTypes.includes(t))];
  const share = (n: number, all: number) => (all && n ? <span className="sub">{num(Math.round((n / all) * 1000) / 10)}%</span> : null);
  const fields = (r?: Round) => <div className="fields">{r && <input type="hidden" name="id" value={r.id} />}<label className="wide">{tr('Round name')}<input name="name" required maxLength={60} defaultValue={r?.name ?? tr('Round {n}', { n: num(rows.filter((x) => x.id).length + 1) })} /></label><label>{tr('Fire started')}<input type="date" name="start_date" required defaultValue={r?.start_date ?? todayDhaka()} /></label><label>{tr('Fire ended')}<input type="date" name="end_date" defaultValue={r?.end_date ?? ''} /></label><label className="wide">{tr('Note')}<input name="note" defaultValue={r?.note ?? ''} /></label></div>;
  return (
    <div className="stack"><div className="head"><div><h1>{tr('Kiln rounds')}</h1><p>{tr('How many good bricks, broken bricks and adhla each round gave.')}</p></div><div className="row">{office && <Popup label={tr('Start a round')} icon={<Plus size={18} aria-hidden />}><ActionForm action={saveRound} submit={tr('Save round')}>{fields()}</ActionForm></Popup>}<PrintButton /></div></div>
      <div className="stack">
        <section className="sheet scroll"><table><thead><tr><th>{tr('Round')}</th><th className="num">{tr('Loaded')}</th><th className="num">{tr('Unloaded')}</th>{types.map((t) => <th key={t} className="num">{tr(t)}</th>)}<th className="num">{tr('Broken')}</th><th>{tr('Materials used')}</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td style={{ minWidth: 150 }}>{r.name ?? tr('No round chosen')}<span className="sub">{r.start_date && `${day(r.start_date)} – ${r.end_date ? day(r.end_date) : tr('still burning')}`}{r.note && `, ${r.note}`}</span>{office && r.id > 0 && <span className="acts noprint" style={{ marginTop: 6 }}><Popup label={tr('Edit')} title={tr('Edit {name}', { name: r.name! })} look="link plain"><ActionForm action={saveRound} submit={tr('Save')}>{fields(r)}</ActionForm></Popup>{!r.loaded && !r.unloaded && <Delete action={deleteRound} id={r.id} what={r.name!} />}</span>}</td><td className="num">{num(r.loaded)}</td><td className="num">{num(r.unloaded)}</td>{types.map((t) => <td key={t} className="num">{num(r.types[t] ?? 0)}{share(r.types[t] ?? 0, r.unloaded)}</td>)}<td className="num">{num(r.broken)}{share(r.broken, r.unloaded)}</td><td>{r.used.map((u) => `${tr(u.name)} ${qty(u.n)} ${tr(u.unit)}`).join(', ')}</td></tr>)}
            {!rows.length && <tr><td colSpan={5} className="empty">{tr('No rounds yet. Add the first round, then choose it when you record production.')}</td></tr>}</tbody></table></section>
      </div>
    </div>
  );
}
