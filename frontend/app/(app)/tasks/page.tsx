import { Check, Plus, Repeat, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { addDays } from '@/lib/format';
import { date, link, type Search } from '@/lib/list';
import { Popup } from '@/components/Window';
import { Cards } from '@/components/Cards';
import { ListHead } from '@/components/Lists';
import { Delete } from '@/components/Delete';
import { ActionForm } from '@/components/ActionForm';
import { TaskForm, type Task } from '@/components/TaskForm';
import { deleteTask, doneTask } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Tasks') });
const SHOW = [['', 'Today'], ['week', 'This week'], ['month', 'This month'], ['all', 'All tasks']] as const;
const REPEATS: Record<string, string> = { daily: 'Every day', weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' };
type Done = Task & { at: string; by: string | null };
export default async function Tasks({ searchParams }: { searchParams: Search }) {
  const { tr, num, digits, day, lang } = await ui();
  const office = (await requireUser('tasks')).role !== 'employee';
  const sp = await searchParams, one = date(sp.day), show = !one && SHOW.some(([s]) => s === sp.show) ? (sp.show as string) : '';
  const { today, open, done, users } = await get<{ today: string; open: Task[]; done: Done[]; users: { id: number; name: string }[] }>('tasks', { show, day: one });
  const week = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'short', timeZone: 'UTC' });
  const what = (t: Task) => (t.text.length > 60 ? `${t.text.slice(0, 60)}…` : t.text);
  const often = (t: Task) => (t.repeats ? <span className="badge info"><Repeat size={14} aria-hidden />{tr(REPEATS[t.repeats])}</span> : <span className="muted">{tr('Only once')}</span>);
  const who = (t: Task) => t.user ?? t.person ?? tr('Everyone');
  return (
    <div className="stack"><ListHead title={tr('Tasks')} sub={one ? day(one, true) : tr('What has to be done, by whom and when.')} tabs={SHOW.map(([s, label]) => [link('/tasks', { show: s }), tr(label), !one && s === show])}>{office && <Popup label={tr('New task')} icon={<Plus size={18} aria-hidden />}><TaskForm users={users} day={one ?? today} /></Popup>}</ListHead>
      <nav className="daypick noprint" aria-label={tr('The next days')}>{Array.from({ length: 7 }, (_, i) => addDays(today, i + 1)).map((d) => <Link key={d} href={link('/tasks', { day: d })} aria-current={d === one || undefined} aria-label={day(d, true)}><small>{week.format(new Date(`${d}T00:00:00Z`))}</small><b>{digits(Number(d.slice(8)))}</b></Link>)}</nav>
      <section className="sheet"><h2>{tr('To do')} <span className="count">{num(open.length)}</span></h2><Cards><thead><tr><th>{tr('Task')}</th><th>{tr('Repeats')}</th><th>{tr('Who')}</th><th>{tr('Date')}</th><th className="noprint" /></tr></thead>
        <tbody>{open.map((t) => <tr key={t.id}><td className="strong pre">{t.text}</td><td>{often(t)}</td><td>{who(t)}</td><td className={t.on < today ? 'late' : ''}>{t.on === today ? tr('Today') : day(t.on)}{t.on < today && <span className="sub late">{tr('Late')}</span>}</td>
          <td className="noprint"><span className="acts">{(!t.repeats || t.on <= today) && <ActionForm action={doneTask} submit={tr('Done')} link className="okform" icon={<Check size={16} aria-hidden />}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="date" value={t.on} /></ActionForm>}{office && <Popup label={tr('Edit')} title={tr('Edit task')} look="link plain"><TaskForm row={t} users={users} day={today} /></Popup>}{office && <Delete action={deleteTask} id={t.id} what={what(t)} />}</span></td></tr>)}
          {!open.length && <tr><td colSpan={5} className="empty">{tr('Nothing to do here.')}</td></tr>}</tbody></Cards></section>
      <section className="sheet"><h2>{tr('Finished')} <span className="count">{num(done.length)}</span></h2><Cards><thead><tr><th>{tr('Task')}</th><th>{tr('Repeats')}</th><th>{tr('Who')}</th><th>{tr('Date')}</th><th>{tr('Finished by')}</th><th className="noprint" /></tr></thead>
        <tbody>{done.map((t) => <tr key={`${t.id}|${t.on}`}><td className="muted pre">{t.text}</td><td>{often(t)}</td><td>{who(t)}</td><td>{day(t.on)}</td><td>{t.by}</td><td className="noprint"><span className="acts"><ActionForm action={doneTask} submit={tr('Not done')} link className="plainform" icon={<RotateCcw size={15} aria-hidden />}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="date" value={t.on} /><input type="hidden" name="undo" value="yes" /></ActionForm>{office && !t.repeats && <Delete action={deleteTask} id={t.id} what={what(t)} />}</span></td></tr>)}
          {!done.length && <tr><td colSpan={6} className="empty">{tr('Nothing finished yet.')}</td></tr>}</tbody></Cards></section>
    </div>
  );
}
