'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { saveProduction } from '@/app/actions';

type Props = { stage: 'loaded' | 'unloaded'; office: boolean; rounds: { id: number; name: string }[]; today: string; brickTypes: string[]; teams: string[]; row?: { id: number; date: string; qty: number; round_id: number | null; brick_type: string | null; note: string | null; party: string }; back: string };
export function LoadForm(p: Props) {
  const { tr } = useUi();
  const router = useRouter();
  return <ActionForm action={saveProduction} submit={p.row ? tr('Save changes') : p.stage === 'loaded' ? tr('Save load') : tr('Save unload')} keep={Boolean(p.row)} clear={!p.row} onDone={p.row ? () => router.push(p.back) : undefined}><Fields {...p} />{p.row && <p style={{ marginTop: 12 }}><Link href={p.back}>{tr('Stop editing')}</Link></p>}</ActionForm>;
}
function Fields({ stage, office, rounds, today, brickTypes, teams, row }: Props) {
  const { tr } = useUi();
  const [round, setRound] = useState(String(row ? row.round_id ?? '' : rounds[0]?.id ?? ''));
  return (
    <div className="fields">
      {row && <input type="hidden" name="id" value={row.id} />}<input type="hidden" name="stage" value={stage} />
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={row?.date ?? today} /></label><label>{tr('Bricks (pcs)')}<input name="qty" required inputMode="numeric" autoComplete="off" defaultValue={row?.qty} /></label>
      <label className="wide">{tr('Round')}<select name="round_id" value={round} onChange={(e) => setRound(e.target.value)}><option value="">{tr('No round')}</option>{rounds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}{office && <option value="new">{tr('Start a new round')}</option>}</select></label>
      {round === 'new' && <label className="wide">{tr('Name of the new round')}<input name="new_round" required maxLength={60} placeholder={tr('Round {n}', { n: rounds.length + 1 })} /></label>}
      {stage === 'unloaded' && <label className="wide">{tr('Brick type')}<select name="brick_type" defaultValue={row?.brick_type ?? brickTypes[0]}><option value="">{tr('Not graded')}</option>{[...new Set([...brickTypes, row?.brick_type ?? ''])].filter(Boolean).map((t) => <option key={t} value={t}>{tr(t)}</option>)}</select></label>}
      <label className="wide">{tr('Team')}<input name="party" list="load-teams" autoComplete="off" defaultValue={row?.party} /><datalist id="load-teams">{teams.map((t) => <option key={t} value={t} />)}</datalist></label>
      <label className="wide">{tr('Note')}<input name="note" maxLength={300} defaultValue={row?.note ?? ''} /></label>
    </div>
  );
}
