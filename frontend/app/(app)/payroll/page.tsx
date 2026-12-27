import { ChevronLeft, ChevronRight, Plus, Printer } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { link, word, type Search } from '@/lib/list';
import { Popup } from '@/components/Window';
import { Finder } from '@/components/Lists';
import { PayrollList, StaffForm, type Pay } from '@/components/PayrollForms';

export const generateMetadata = async () => ({ title: (await ui()).tr('Payroll') });
const move = (m: string, n: number) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + n, 1)).toISOString().slice(0, 7);
export default async function Payroll({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk, monthName } = await ui();
  const user = await requireUser('payroll'), edit = user.role !== 'employee', today = todayDhaka(), sp = await searchParams;
  const m = typeof sp.m === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(sp.m) ? sp.m : today.slice(0, 7), q = word(sp.q);
  const [{ rows: all, gone }, options] = await Promise.all([get<{ rows: Pay[]; gone: Pay[] }>('payroll', { month: m }), getFormData()]);
  const rows = q ? all.filter((r) => `${r.name} ${r.designation ?? ''}`.toLowerCase().includes(q.toLowerCase())) : all;
  const sum = (f: (r: Pay) => number) => all.reduce((a, r) => a + f(r), 0), paid = all.filter((r) => r.paid_on).length;
  // People who got a salary before, but are not on the payroll yet
  const onList = new Set([...all, ...gone].map((r) => r.id)), missing = options.parties.filter((p) => p.type === 'staff' && !onList.has(p.id));
  const add = <Popup label={tr('Add employee')} icon={<Plus size={18} aria-hidden />}><StaffForm people={options.parties} month={m} /></Popup>;
  return (
    <div className="stack">
      <div className="head"><div><h1>{tr('Payroll')}</h1><p>{tr('Salaries of the month, pay slips, and who is paid.')}</p></div><div className="row noprint">{rows.length > 0 && <Link className="btn soft" href={link('/payroll/slip', { m })}><Printer size={18} aria-hidden />{tr('Print all pay slips')}</Link>}{edit && add}</div></div>
      <nav className="monthpick" aria-label={tr('Month')}><Link className="x noprint" href={link('/payroll', { m: move(m, -1) })} aria-label={tr('Month before')}><ChevronLeft size={20} aria-hidden /></Link><b>{monthName(m)}</b><Link className="x noprint" href={link('/payroll', { m: move(m, 1) })} aria-label={tr('Next month')}><ChevronRight size={20} aria-hidden /></Link></nav>
      <dl className="figures"><div><dt>{tr('Net pay')}</dt><dd>{tk(sum((r) => r.net))}</dd></div><div><dt>{tr('Paid or taken')}</dt><dd className="good">{tk(sum((r) => r.net - r.left))}</dd></div><div><dt>{tr('Left to pay')}</dt><dd className={sum((r) => r.left) > 0 ? 'bad' : ''}>{tk(sum((r) => r.left))}</dd></div><div><dt>{tr('Ticked as paid')}</dt><dd>{tr('{a} of {b}', { a: num(paid), b: num(all.length) })}</dd></div></dl>
      {(all.length > 8 || q) && <Finder q={q} search={tr('Name or designation')} keep={{ m }} reset={q ? link('/payroll', { m }) : undefined} />}
      <PayrollList key={m} rows={rows} month={m} today={today} ceo={user.role === 'ceo'} edit={edit} />
      {!rows.length && <div className="sheet empty"><p>{q ? tr('Nothing found.') : tr('Nobody is on the payroll in this month. Add an employee with the monthly salary.')}</p></div>}
      {edit && !q && missing.length > 0 && <section className="sheet noprint"><h2>{tr('Staff in the khata, not on the payroll yet')}</h2><p className="muted" style={{ margin: '4px 0 10px' }}>{tr('Use “Add employee” and write one of these names to give a monthly salary.')}</p><p>{missing.map((p) => p.name).join(', ')}</p></section>}
      {edit && gone.length > 0 && <section className="sheet noprint"><h2>{tr('No longer working')}</h2><ul className="plainlist">{gone.map((p) => <li key={p.id}><span>{p.name}<span className="sub">{p.designation}</span></span><Popup label={tr('Edit')} title={p.name} look="link plain"><StaffForm row={p} month={m} /></Popup></li>)}</ul></section>}
    </div>
  );
}
