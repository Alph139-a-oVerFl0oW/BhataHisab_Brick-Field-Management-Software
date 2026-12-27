import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, getSettings, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { link, type Search } from '@/lib/list';
import { PrintButton } from '@/components/Print';
import type { Pay } from '@/components/PayrollForms';

export const generateMetadata = async () => ({ title: (await ui()).tr('Pay slip') });
export default async function Slips({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk, day, digits, monthName } = await ui();
  await requireUser('payroll');
  const sp = await searchParams, today = todayDhaka(), m = typeof sp.m === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(sp.m) ? sp.m : today.slice(0, 7), ids = typeof sp.ids === 'string' && /^[\d,]{1,400}$/.test(sp.ids) ? sp.ids : undefined;
  const [{ rows }, co] = await Promise.all([get<{ rows: Pay[] }>('payroll', { month: m, ids }), getSettings()]);
  return (
    <div className="stack payslips">
      <div className="head noprint"><div><h1>{rows.length > 1 ? tr('Pay slips') : tr('Pay slip')}</h1><p>{monthName(m)}</p></div><div className="row"><Link className="btn quiet" href={link('/payroll', { m })}>{tr('Close')}</Link>{rows.length > 0 && <PrintButton />}</div></div>
      {rows.map((r) => <article key={r.id} className="sheet payslip">
        <header><div><h2>{co.company}</h2><p>{[co.address, co.phone && digits(co.phone)].filter(Boolean).join(', ')}</p></div><div className="num"><b>{tr('Pay slip')}</b><p>{monthName(m)}</p></div></header>
        <dl><div><dt>{tr('Employee')}</dt><dd>{r.name}</dd></div>{r.designation && <div><dt>{tr('Designation')}</dt><dd>{r.designation}</dd></div>}{r.phone && <div><dt>{tr('Phone')}</dt><dd>{digits(r.phone)}</dd></div>}<div><dt>{tr('Absent days')}</dt><dd>{num(r.absent)}</dd></div></dl>
        <table><thead><tr><th>{tr('Earnings')}</th><th className="num">{tr('Amount')}</th></tr></thead><tbody><tr><td>{tr('Monthly salary')}</td><td className="num">{tk(r.base)}</td></tr><tr><td>{tr('Bonus')}</td><td className="num">{tk(r.bonus)}</td></tr></tbody>
          <thead><tr><th>{tr('Deductions')}</th><th className="num">{tr('Amount')}</th></tr></thead><tbody><tr><td>{tr('Absent {n} days', { n: num(r.absent) })}</td><td className="num">{tk(-r.absent_cut)}</td></tr><tr><td>{tr('Other deduction')}{r.note && <span className="sub">{r.note}</span>}</td><td className="num">{tk(-r.cut)}</td></tr></tbody>
          <tfoot><tr><td>{tr('Net pay')}</td><td className="num">{tk(r.net)}</td></tr></tfoot></table>
        <table className="paidpart"><tbody>{r.taken > 0 && <tr><td>{tr('Already taken')}</td><td className="num">{tk(r.taken)}</td></tr>}{r.paid_on ? <tr className="strong"><td>{tr('Paid on {d}', { d: day(r.paid_on) })}</td><td className="num">{tk(r.paid ?? 0)}</td></tr> : <tr className="strong"><td>{tr('Left to pay')}</td><td className="num">{tk(r.left)}</td></tr>}{r.ahead > 0 && <tr><td>{tr('Taken too much, counts next month')}</td><td className="num">{tk(r.ahead)}</td></tr>}</tbody></table>
        <footer><span>{tr('For {company}', { company: co.company })}</span><span>{tr('Signature of {name}', { name: r.name })}</span></footer>
      </article>)}
      {!rows.length && <div className="sheet empty"><p>{tr('Nobody is on the payroll in this month. Add an employee with the monthly salary.')}</p></div>}
    </div>
  );
}
