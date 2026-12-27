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
      {rows.map((r) => <article key={r.id} className="payslip">
        <header><div><h2>{co.company}</h2><p>{[co.address, co.phone && digits(co.phone)].filter(Boolean).join(', ') || tr('Brick field management')}</p></div><div className="num"><b className="caps">{tr('Pay slip')}</b><p>{monthName(m)}</p></div></header>
        <dl><div><dt>{tr('Employee')}:</dt><dd>{r.name}</dd></div><div><dt>{tr('Designation')}:</dt><dd>{r.designation ?? '-'}</dd></div><div><dt>{tr('Phone')}:</dt><dd>{r.phone ? digits(r.phone) : '-'}</dd></div><div><dt>{tr('Status')}:</dt><dd>{r.paid_on ? tr('Paid on {d}', { d: day(r.paid_on) }) : tr('Not paid')}</dd></div><div><dt>{tr('Working days')}:</dt><dd>{num(30)}</dd></div><div><dt>{tr('Present days')}:</dt><dd>{num(30 - r.absent)}</dd></div><div><dt>{tr('Payment method')}:</dt><dd>{r.method === 'bank' ? tr('Bank transfer') : tr('Cash')}</dd></div>{r.method === 'bank' && <><div><dt>{tr('Bank name')}:</dt><dd>{[r.bank_name, r.bank_branch].filter(Boolean).join(', ')}</dd></div>{r.account_name && <div><dt>{tr('Account name')}:</dt><dd>{r.account_name}</dd></div>}<div><dt>{tr('Account number')}:</dt><dd>{r.account_no}</dd></div></>}</dl>
        <table><tbody>
          <tr className="earn"><th scope="col">{tr('Earnings')}</th><th scope="col">{tr('Amount')}</th></tr>
          <tr><td>{tr('Monthly salary')}</td><td>{tk(r.base)}</td></tr><tr><td>{tr('Bonus')}</td><td>{tk(r.bonus)}</td></tr>
          <tr className="less"><th scope="col">{tr('Deductions')}</th><th scope="col">{tr('Amount')}</th></tr>
          <tr><td>{tr('Absent ({n} days)', { n: num(r.absent) })}</td><td className="minus">{tk(-r.absent_cut)}</td></tr><tr><td>{tr('Other deduction')}{r.note && ` (${r.note})`}</td><td className="minus">{tk(-r.cut)}</td></tr>
          <tr className="net"><td>{tr('Net pay')}</td><td>{tk(r.net)}</td></tr>
          {r.taken > 0 && <tr><td>{tr('Already taken')}</td><td>{tk(r.taken)}</td></tr>}
          {(r.taken > 0 || r.paid_on) && <tr className="now"><td>{r.paid_on ? tr('Paid on {d}', { d: day(r.paid_on) }) : tr('Left to pay')}</td><td>{tk(r.paid_on ? r.paid ?? 0 : r.left)}</td></tr>}
          {r.ahead > 0 && <tr><td>{tr('Taken too much, counts next month')}</td><td>{tk(r.ahead)}</td></tr>}
        </tbody></table>
        <p className="made">{tr('Made on {d}, {company}', { d: day(today), company: co.company })}</p>
        <footer><div><span>{tr('Authorized signature')}</span><b>{co.company}</b></div><div><span>{tr('Signature of receiver')}</span><b>{r.name}</b></div></footer>
      </article>)}
      {!rows.length && <div className="sheet empty"><p>{tr('Nobody is on the payroll in this month. Add an employee with the monthly salary.')}</p></div>}
    </div>
  );
}
