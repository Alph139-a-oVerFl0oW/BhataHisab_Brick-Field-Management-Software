import { Plus } from 'lucide-react';
import { Popup } from '@/components/Window';
import { Combo } from '@/components/Combo';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import Link from 'next/link';
import { todayDhaka } from '@/lib/format';
import { ActionForm } from '@/components/ActionForm';
import { Delete } from '@/components/Delete';
import { deleteHeadcount, saveHeadcount } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Labour & salary') });
export default async function Labour() {
  const { tr, num, tk, day, monthName } = await ui();
  const user = await requireUser('labour'), office = user.role !== 'employee';
  const { teams, months, staff } = await get<{ teams: { id: number; date: string; team: string; headcount: number }[]; months: { m: string; cost: number; roj: number; counted: number; mistree: number }[]; staff: { id: number; name: string; m: string; v: number }[] }>('labour');
  const cols = [...new Set(staff.map((s) => s.m))].sort().slice(-6), people = [...new Map(staff.map((s) => [s.id, s.name]))];
  return (
    <div className="stack"><div className="head"><h1>{tr('Labour & salary')}</h1><div className="row"><Popup label={tr('Count a team')} icon={<Plus size={18} aria-hidden />}><ActionForm action={saveHeadcount} submit={tr('Save count')}><div className="fields"><label>{tr('Date')}<input type="date" name="date" required defaultValue={todayDhaka()} /></label><label>{tr('People')}<input name="headcount" required inputMode="numeric" /></label><label className="wide">{tr('Team')}<Combo name="team" required options={teams.map((t) => ({ value: t.team }))} /></label></div></ActionForm></Popup>{office && user.access.includes('cash') && <Link className="btn quiet" href="/cashbook">{tr('Pay labour and salary from the cash book')}</Link>}</div></div>
      <div className="stack">
        <section className="sheet scroll"><h2>{tr('People working now')}</h2><table><thead><tr><th>{tr('Team')}</th><th>{tr('Counted on')}</th><th className="num">{tr('People')}</th>{office && <th />}</tr></thead><tbody>{teams.map((t) => <tr key={t.id}><td>{t.team}</td><td>{day(t.date)}</td><td className="num">{num(t.headcount)}</td>{office && <td className="num"><Delete action={deleteHeadcount} id={t.id} what={tr('this count')} /></td>}</tr>)}{!teams.length && <tr><td colSpan={4} className="empty">{tr('No headcount yet.')}</td></tr>}</tbody><tfoot><tr><td colSpan={2}>{tr('Total')}</td><td className="num">{num(teams.reduce((a, t) => a + t.headcount, 0))}</td>{office && <td />}</tr></tfoot></table></section>
        {office && <>
        <section className="sheet scroll"><h2>{tr('Daily labour')}</h2><p className="muted small">{tr('Roj are counted from cash book entries that have a quantity.')}</p><table><thead><tr><th>{tr('Month')}</th><th className="num">{tr('Roj')}</th><th className="num">{tr('Average per roj')}</th><th className="num">{tr('Daily labour')}</th><th className="num">{tr('Mistree & trades')}</th></tr></thead><tbody>{months.map((m) => <tr key={m.m}><td>{monthName(m.m)}</td><td className="num">{num(m.roj)}</td><td className="num">{m.roj ? tk(Math.round(m.counted / m.roj)) : ''}</td><td className="num">{num(m.cost)}</td><td className="num">{num(m.mistree)}</td></tr>)}</tbody></table></section>
        <section className="sheet scroll"><h2>{tr('Salary paid')}</h2><table><thead><tr><th>{tr('Name')}</th>{cols.map((c) => <th key={c} className="num">{monthName(c)}</th>)}<th className="num">{tr('Total')}</th></tr></thead><tbody>{people.map(([id, name]) => { const mine = staff.filter((s) => s.id === id); return <tr key={id}><td><Link href={`/parties/${id}`}>{name}</Link></td>{cols.map((c) => <td key={c} className="num">{num(mine.find((s) => s.m === c)?.v)}</td>)}<td className="num strong">{num(mine.reduce((a, s) => a + s.v, 0))}</td></tr>; })}{!people.length && <tr><td colSpan={2} className="empty">{tr('No salary paid yet.')}</td></tr>}</tbody></table></section>
        </>}
      </div></div>
  );
}
