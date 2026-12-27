import { Plus } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, getFormData, getSettings, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { date, link, number, type Search } from '@/lib/list';
import { Popup } from '@/components/Window';
import { Cards } from '@/components/Cards';
import { Finder, ListHead } from '@/components/Lists';
import { UnloadForm, type UnloadRow } from '@/components/UnloadForm';
import { ActionForm } from '@/components/ActionForm';
import { deleteUnload } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Unload khata') });
type Row = { id: number; date: string; qty: number; brick_type: string | null; note: string | null; round_id: number | null; round: string | null; party: string | null; party_type: string | null };
export default async function Unload({ searchParams }: { searchParams: Search }) {
  const { tr, num, day, partyLabel } = await ui();
  const office = (await requireUser('production')).role !== 'employee';
  const sp = await searchParams, from = date(sp.from), to = date(sp.to), round = number(sp.round);
  const [{ rows, rounds, kiln }, options, co] = await Promise.all([get<{ rows: Row[]; rounds: { id: number; name: string }[]; kiln: number }>('loads', { stage: 'unloaded', from, to, round }), getFormData(), getSettings()]);
  // Records of the same day, round, team and note are one unload
  const days = new Map<string, UnloadRow & { round: string | null; team: string | null }>();
  for (const r of rows) {
    const k = [r.date, r.round_id, r.party, r.party_type, r.note].join('|');
    const d = days.get(k) ?? { ids: [], date: r.date, round_id: r.round_id, round: r.round, team: r.party, party: r.party ? partyLabel({ name: r.party, type: r.party_type! }) : '', note: r.note, qty: {} };
    d.ids.push(r.id); d.qty[r.brick_type ?? ''] = (d.qty[r.brick_type ?? ''] ?? 0) + r.qty;
    days.set(k, d);
  }
  const list = [...days.values()], used = new Set(rows.map((r) => r.brick_type ?? '')), cols = [...co.brickTypes, ...[...used].filter((t) => !co.brickTypes.includes(t))];
  const sum = (t?: string) => rows.reduce((a, r) => a + (t === undefined || (r.brick_type ?? '') === t ? r.qty : 0), 0), total = (d: UnloadRow) => Object.values(d.qty).reduce((a, n) => a + n, 0);
  const form = { office, rounds, today: todayDhaka(), teams: options.parties.filter((p) => p.type === 'unload') };
  return (
    <div className="stack"><ListHead title={tr('Unload khata')} sub={from || to ? [day(from), day(to)].filter(Boolean).join(' – ') : tr('Bricks taken out of the kiln, by type.')}><Popup label={tr('New unload')} icon={<Plus size={18} aria-hidden />}><UnloadForm {...form} types={co.brickTypes} /></Popup></ListHead>
      <Finder from={from ?? null} to={to ?? null} reset={from || to || round ? '/unload' : undefined}><label>{tr('Round')}<select name="round" defaultValue={round ?? ''} key={round}><option value="">{tr('All rounds')}</option>{rounds.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}<option value="0">{tr('No round')}</option></select></label></Finder>
      <dl className="figures"><div><dt>{tr('Bricks unloaded')}</dt><dd>{num(sum())}</dd></div>{cols.filter((t) => used.has(t)).map((t) => <div key={t}><dt>{t ? tr(t) : tr('Not graded')}</dt><dd>{num(sum(t))}{sum() > 0 && <span className="sub">{num(Math.round((sum(t) / sum()) * 1000) / 10)}%</span>}</dd></div>)}<div><dt>{tr('In the kiln now')}</dt><dd className={kiln < 0 ? 'bad' : ''}>{num(kiln)}</dd></div></dl>
      <div className="sheet"><Cards><thead><tr><th>{tr('Date')}</th><th>{tr('Round')}</th>{cols.map((t) => <th key={t} className="num">{t ? tr(t) : tr('Not graded')}</th>)}<th className="num">{tr('Total bricks')}</th>{office && <th className="noprint" />}</tr></thead>
        <tbody>{list.map((d) => <tr key={d.ids[0]}><td>{day(d.date)}</td><td>{d.round ? <Link href={link('/unload', { from, to, round: d.round_id })}>{d.round}</Link> : <span className="muted">{tr('No round')}</span>}<span className="sub">{[d.team, d.note && tr(d.note)].filter(Boolean).join(', ')}</span></td>{cols.map((t) => <td key={t} className="num">{num(d.qty[t] ?? 0)}</td>)}<td className="num strong">{num(total(d))}</td>
          {office && <td className="noprint"><span className="acts"><Popup label={tr('Edit')} title={tr('Edit record')} look="link plain"><UnloadForm {...form} types={[...new Set([...co.brickTypes, ...Object.keys(d.qty)])]} row={{ ids: d.ids, date: d.date, round_id: d.round_id, party: d.party, note: d.note, qty: d.qty }} /></Popup><ActionForm action={deleteUnload} submit={tr('Delete')} link confirm={tr('Delete {what}? This can’t be undone.', { what: `${day(d.date)}, ${num(total(d))}` })}>{d.ids.map((id) => <input key={id} type="hidden" name="item_id" value={id} />)}</ActionForm></span></td>}</tr>)}
          {!list.length && <tr><td colSpan={cols.length + 4} className="empty">{tr('Nothing unloaded yet.')}</td></tr>}</tbody></Cards></div>
    </div>
  );
}
