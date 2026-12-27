'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { typed } from '@/lib/format';
import { saveMove } from '@/app/actions';

type Props = { materials: { id: number; name: string; unit: string; stock: number }[]; kinds: Record<string, string>; rounds: { id: number; name: string }[]; today: string };
/** What was used, lost, added or counted. It shows the stock of the chosen material, and what is left after saving. */
export function MaterialForm(p: Props) {
  const { tr } = useUi();
  return <ActionForm action={saveMove} submit={tr('Save')} clear><Fields {...p} /></ActionForm>;
}
function Fields({ materials, kinds, rounds, today }: Props) {
  const { tr, qty } = useUi();
  const [id, setId] = useState(''), [kind, setKind] = useState('used'), [text, setText] = useState('');
  const m = materials.find((x) => String(x.id) === id), n = typed(text);
  const takes = kind === 'used' || kind === 'lost', left = !m ? 0 : kind === 'counted' ? n : Math.round((m.stock + (takes ? -n : n)) * 1000) / 1000, bad = takes && n > 0 && left < 0;
  return (
    <div className="fields">
      <label className="wide">{tr('Material')}<select name="material_id" required value={id} onChange={(e) => { setId(e.target.value); setText(''); }}><option value="">{tr('Choose a material')}</option>{materials.map((x) => <option key={x.id} value={x.id}>{tr(x.name)} ({qty(x.stock)} {tr(x.unit)})</option>)}</select></label>
      <label className="wide">{tr('What happened')}<select name="kind" value={kind} onChange={(e) => { setKind(e.target.value); setText(''); }}>{Object.entries(kinds).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label>
      <label>{tr('Quantity')}{m && ` (${tr(m.unit)})`}<input name="qty" required inputMode="decimal" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} /></label>
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={today} /></label>
      {m && <div className="result"><span>{tr('In stock now')}: {qty(m.stock)} {tr(m.unit)}</span><span>{tr('After saving')} <b className={bad ? 'bad' : ''}>{text ? qty(left) : qty(m.stock)}</b></span></div>}
      {m && bad && <p className="wide msg err">{tr('This is more than the stock. You can use up to {n} {unit}.', { n: qty(Math.max(0, m.stock)), unit: tr(m.unit) })}</p>}
      {kind !== 'counted' && <label className="wide">{tr('Round')}<select name="round_id" defaultValue={rounds[0]?.id ?? ''}><option value="">{tr('No round')}</option>{rounds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
      <label className="wide">{tr('Note')}<input name="note" maxLength={300} autoComplete="off" /></label>
    </div>
  );
}
