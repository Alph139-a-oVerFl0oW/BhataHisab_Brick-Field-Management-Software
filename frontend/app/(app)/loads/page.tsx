import { Plus } from 'lucide-react';
import { Popup, RouteWindow } from '@/components/Window';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, getFormData, getSettings, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { date, link, number, type Search } from '@/lib/list';
import { Finder, ListHead } from '@/components/Lists';
import { LoadForm } from '@/components/LoadForm';
import { Delete } from '@/components/Delete';
import { deleteProduction } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Load khata') });
type Row = { id: number; date: string; qty: number; brick_type: string | null; note: string | null; round_id: number | null; round: string | null; party: string | null; party_type: string | null };
export default async function Loads({ searchParams }: { searchParams: Search }) {
  const { tr, num, day, partyLabel } = await ui();
  const office = (await requireUser('production')).role !== 'employee';
  const sp = await searchParams, stage = sp.stage === 'unloaded' ? 'unloaded' : 'loaded', out = stage === 'unloaded', from = date(sp.from), to = date(sp.to), round = number(sp.round), edit = Number(number(sp.edit)) || 0;
  const [{ rows, totals, rounds, kiln, raw }, options, co] = await Promise.all([get<{ rows: Row[]; totals: { round_id: number; round: string | null; qty: number; first: string; last: string }[]; rounds: { id: number; name: string }[]; kiln: number; raw: number }>('loads', { stage, from, to, round }), getFormData(), getSettings()]);
  const keep = { stage: out ? stage : undefined, from, to, round }, row = office ? rows.find((r) => r.id === edit) : undefined;
  return (
    <div className="stack"><ListHead title={out ? tr('Unload khata') : tr('Load khata')} sub={from || to ? [day(from), day(to)].filter(Boolean).join(' – ') : undefined} tabs={[['/loads', tr('Loading'), !out], ['/loads?stage=unloaded', tr('Unloading'), out]]}><Popup label={out ? tr('New unload') : tr('New load')} icon={<Plus size={18} aria-hidden />}><LoadForm {...{ stage, office, rounds, today: todayDhaka(), brickTypes: co.brickTypes }} teams={options.parties.filter((p) => p.type === (out ? 'unload' : 'load')).map((p) => p.label)} /></Popup></ListHead>
      <Finder from={from ?? null} to={to ?? null} keep={{ stage: keep.stage }} reset={from || to || round ? link('/loads', { stage: keep.stage }) : undefined}><label>{tr('Round')}<select name="round" defaultValue={round ?? ''} key={round}><option value="">{tr('All rounds')}</option>{rounds.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}<option value="0">{tr('No round')}</option></select></label></Finder>
      <dl className="figures"><div><dt>{out ? tr('Bricks unloaded') : tr('Bricks loaded')}</dt><dd>{num(totals.reduce((a, t) => a + t.qty, 0))}</dd></div><div><dt>{tr('In the kiln now')}</dt><dd className={kiln < 0 ? 'bad' : ''}>{num(kiln)}</dd></div><div><dt>{tr('Raw bricks left to load')}</dt><dd className={raw < 0 ? 'bad' : ''}>{num(raw)}</dd></div></dl>
      <div className="stack">
        <section className="sheet scroll"><h2>{tr('By round')}</h2><table><thead><tr><th>{tr('Round')}</th><th>{tr('First day')}</th><th>{tr('Last day')}</th><th className="num">{tr('Bricks')}</th></tr></thead><tbody>{totals.map((t) => <tr key={t.round_id}><td><Link href={link('/loads', { ...keep, round: t.round_id })}>{t.round ?? tr('No round')}</Link></td><td>{day(t.first)}</td><td>{day(t.last)}</td><td className="num strong">{num(t.qty)}</td></tr>)}{!totals.length && <tr><td colSpan={4} className="empty">{out ? tr('Nothing unloaded yet.') : tr('Nothing loaded yet.')}</td></tr>}</tbody></table></section>
        <section className="sheet scroll"><h2>{tr('Day by day')}</h2><table><thead><tr><th>{tr('Date')}</th><th>{tr('Round')}</th><th>{tr('Details')}</th><th className="num">{tr('Quantity')}</th>{office && <th className="noprint" />}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{day(r.date)}</td><td>{r.round ?? <span className="muted">{tr('No round')}</span>}</td><td>{out ? (r.brick_type ? tr(r.brick_type) : tr('Not graded')) : tr('Raw bricks')}<span className="sub">{[r.party, r.note && tr(r.note)].filter(Boolean).join(', ')}</span></td><td className="num strong">{num(r.qty)}</td>{office && <td className="noprint"><span className="acts"><Link className="chip" scroll={false} href={link('/loads', { ...keep, edit: r.id })}>{tr('Edit')}</Link><Delete action={deleteProduction} id={r.id} what={tr('this record')} /></span></td>}</tr>)}
            {!rows.length && <tr><td colSpan={5} className="empty">{out ? tr('Nothing unloaded yet.') : tr('Nothing loaded yet.')}</td></tr>}</tbody></table></section></div>
      {row && <RouteWindow title={tr('Edit record')} back={link('/loads', keep)}><LoadForm {...{ stage, office, rounds, today: todayDhaka(), brickTypes: co.brickTypes }} teams={options.parties.filter((p) => p.type === (out ? 'unload' : 'load')).map((p) => p.label)} row={{ ...row, party: row.party ? partyLabel({ name: row.party, type: row.party_type! }) : '' }} /></RouteWindow>}
    </div>
  );
}
