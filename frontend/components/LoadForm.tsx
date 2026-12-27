'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { NameField, type Person } from './NameBox';
import { saveProduction } from '@/app/actions';

type Props = { office: boolean; rounds: { id: number; name: string }[]; today: string; teams: Person[]; row?: { id: number; date: string; qty: number; round_id: number | null; brick_type: string | null; note: string | null; party: string } };
export function LoadForm(p: Props) {
  const { tr } = useUi();
  return <ActionForm action={saveProduction} submit={p.row ? tr('Save changes') : tr('Save load')} clear={!p.row}><Fields {...p} /></ActionForm>;
}
function Fields({ office, rounds, today, teams, row }: Props) {
  const { tr } = useUi();
  const [round, setRound] = useState(String(row ? row.round_id ?? '' : rounds[0]?.id ?? ''));
  return (
    <div className="fields">
      {row && <input type="hidden" name="id" value={row.id} />}<input type="hidden" name="stage" value="loaded" />
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={row?.date ?? today} /></label><label>{tr('Bricks (pcs)')}<input name="qty" required inputMode="numeric" autoComplete="off" defaultValue={row?.qty} /></label>
      <label className="wide">{tr('Round')}<select name="round_id" value={round} onChange={(e) => setRound(e.target.value)}><option value="">{tr('No round')}</option>{rounds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}{office && <option value="new">{tr('Start a new round')}</option>}</select></label>
      {round === 'new' && <label className="wide">{tr('Name of the new round')}<input name="new_round" required maxLength={60} placeholder={tr('Round {n}', { n: rounds.length + 1 })} /></label>}
      <NameField title={tr('Team')} className="wide" people={teams} start={row?.party} />
      <label className="wide">{tr('Note')}<input name="note" maxLength={300} defaultValue={row?.note ?? ''} /></label>
    </div>
  );
}
