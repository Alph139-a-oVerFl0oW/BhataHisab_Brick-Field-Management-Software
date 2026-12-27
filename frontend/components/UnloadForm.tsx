'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { NameField, type Person } from './NameBox';
import { typed } from '@/lib/format';
import { changeStock, saveUnload } from '@/app/actions';

export type UnloadRow = { ids: number[]; date: string; round_id: number | null; party: string; note: string | null; qty: Record<string, number> };
type Props = { office: boolean; rounds: { id: number; name: string }[]; today: string; types: string[]; teams: Person[]; row?: UnloadRow };
/** One unload: every brick type that came out has its own box. */
export function UnloadForm(p: Props) {
  const { tr } = useUi();
  return <ActionForm action={saveUnload} submit={p.row ? tr('Save changes') : tr('Save unload')} clear={!p.row}><Fields {...p} /></ActionForm>;
}
function Fields({ office, rounds, today, types, teams, row }: Props) {
  const { tr, num } = useUi();
  const [round, setRound] = useState(String(row ? row.round_id ?? '' : rounds[0]?.id ?? '')), [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(row?.qty ?? {}).map(([k, v]) => [k, String(v)])));
  return (
    <div className="fields">
      {row?.ids.map((id) => <input key={id} type="hidden" name="item_id" value={id} />)}
      <label>{tr('Round')}<select name="round_id" value={round} onChange={(e) => setRound(e.target.value)}><option value="">{tr('No round')}</option>{rounds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}{office && <option value="new">{tr('Start a new round')}</option>}</select></label>
      <label>{tr('Unload date')}<input type="date" name="date" required defaultValue={row?.date ?? today} /></label>
      {round === 'new' && <label className="wide">{tr('Name of the new round')}<input name="new_round" required maxLength={60} placeholder={tr('Round {n}', { n: rounds.length + 1 })} /></label>}
      <div className="panel"><p className="strong" style={{ marginBottom: 10 }}>{tr('How many bricks of each type')}</p><div className="fields three">{types.map((t) => <label key={t}>{t ? tr(t) : tr('Not graded')}<input type="hidden" name="item_type" value={t} /><input name="item_qty" inputMode="numeric" autoComplete="off" placeholder="0" value={qty[t] ?? ''} onChange={(e) => setQty({ ...qty, [t]: e.target.value })} /></label>)}</div></div>
      <div className="result"><span>{tr('Total bricks')}</span><b>{num(Object.values(qty).reduce((a, v) => a + typed(v), 0))}</b></div>
      <NameField title={tr('Team')} note={tr('if any')} people={teams} start={row?.party} />
      <label>{tr('Note')}<input name="note" maxLength={300} defaultValue={row?.note ?? ''} /></label>
    </div>
  );
}

/** A correction of the stock, with its reason. */
export function StockForm({ types, today }: { types: string[]; today: string }) {
  const { tr } = useUi();
  return <ActionForm action={changeStock} submit={tr('Save stock')} clear><StockFields types={types} today={today} /></ActionForm>;
}
function StockFields({ types, today }: { types: string[]; today: string }) {
  const { tr } = useUi();
  const [plus, setPlus] = useState(''), [minus, setMinus] = useState('');
  return (
    <div className="fields">
      <label className="wide">{tr('Why does the stock change?')}<input name="reason" required maxLength={300} placeholder={tr('Counted again, broken in rain, bought from outside')} /></label>
      <label>{tr('Brick type')}<select name="brick_type" required defaultValue=""><option value="" disabled>{tr('Choose')}</option>{types.map((t) => <option key={t} value={t}>{tr(t)}</option>)}<option value="raw">{tr('Raw bricks')}</option></select></label>
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={today} /></label>
      <label><span className="good">{tr('Add to stock')} (+)</span><input name="plus" inputMode="numeric" autoComplete="off" value={plus} onChange={(e) => { setPlus(e.target.value); if (e.target.value) setMinus(''); }} /></label>
      <label><span className="bad">{tr('Take from stock')} (−)</span><input name="minus" inputMode="numeric" autoComplete="off" value={minus} onChange={(e) => { setMinus(e.target.value); if (e.target.value) setPlus(''); }} /></label>
    </div>
  );
}
