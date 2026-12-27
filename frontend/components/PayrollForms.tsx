'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Banknote, Check, Landmark, Printer, X } from 'lucide-react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { Avatar } from './Avatar';
import { NameField, type Person } from './NameBox';
import { Popup } from './Window';
import { typed } from '@/lib/format';
import { link } from '@/lib/list';
import { editPayroll, payPayroll, savePayrollStaff, undoPayroll } from '@/app/actions';

export type PayWay = { method: string | null; bank_name: string | null; bank_branch: string | null; account_name: string | null; account_no: string | null };
export type Pay = { id: number; name: string; phone: string | null; designation: string | null; base: number; salary: number; start_month: string; active: boolean | number; absent: number; absent_cut: number; bonus: number; cut: number; note: string | null; net: number; taken: number; left: number; ahead: number; paid: number | null; paid_on: string | null; paid_by: string | null } & PayWay;

/** Cash, or a bank transfer with the account it goes to. */
function PayWayFields({ row }: { row?: PayWay & { name: string } }) {
  const { tr } = useUi();
  const [way, setWay] = useState(row?.method === 'bank' ? 'bank' : 'cash');
  return <>
    <label className="wide">{tr('Payment method')}<select name="method" value={way} onChange={(e) => setWay(e.target.value)}><option value="cash">{tr('Cash')}</option><option value="bank">{tr('Bank transfer')}</option></select></label>
    {way === 'bank' && <div className="fields wide bankbox">
      <label>{tr('Bank name')}<input name="bank_name" required maxLength={120} autoComplete="off" defaultValue={row?.bank_name ?? ''} placeholder={tr('for example: Sonali Bank')} /></label>
      <label>{tr('Branch')}<input name="bank_branch" maxLength={120} autoComplete="off" defaultValue={row?.bank_branch ?? ''} /></label>
      <label>{tr('Account name')}<input name="account_name" maxLength={120} autoComplete="off" defaultValue={row?.account_name ?? row?.name ?? ''} /></label>
      <label>{tr('Account number')}<input name="account_no" required maxLength={60} autoComplete="off" defaultValue={row?.account_no ?? ''} /></label>
    </div>}
  </>;
}

/** A person on the payroll. A raise counts from now on; paid months keep their figures. */
export function StaffForm({ row, people = [], month }: { row?: Pick<Pay, 'id' | 'name' | 'phone' | 'designation' | 'salary' | 'start_month' | 'active' | keyof PayWay>; people?: Person[]; month: string }) {
  const { tr } = useUi();
  return <ActionForm action={savePayrollStaff} submit={row ? tr('Save changes') : tr('Add employee')} clear={!row}><div className="fields">
    {row ? <input type="hidden" name="id" value={row.id} /> : <NameField className="wide" title={tr('Name')} people={people} first={['staff']} as="staff" required />}
    <label>{tr('Designation')}<input name="designation" maxLength={120} autoComplete="off" defaultValue={row?.designation ?? ''} placeholder={tr('for example: manager, night guard')} /></label>
    <label>{tr('Phone')}<input name="phone" type="tel" maxLength={30} autoComplete="off" defaultValue={row?.phone ?? ''} placeholder="01XXXXXXXXX" /></label>
    <label>{tr('Monthly salary')}<input name="base" inputMode="decimal" required autoComplete="off" defaultValue={row?.salary} /></label>
    <label>{tr('On the payroll from')}<MonthSelect name="start_month" value={row?.start_month ?? month} around={month} /></label>
    <PayWayFields row={row} />
    {row && <label className="check wide"><input type="checkbox" name="active" defaultChecked={Boolean(row.active)} />{tr('Still works here')}</label>}
  </div></ActionForm>;
}

/** A year back and one month ahead. */
export function monthsAround(month: string, more?: string) {
  const [y, m] = month.split('-').map(Number), list = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(y, m - i, 1)).toISOString().slice(0, 7));
  return more && !list.includes(more) ? [...list, more] : list;
}
function MonthSelect({ name, value, around }: { name: string; value: string; around: string }) {
  const { monthName } = useUi();
  return <select name={name} defaultValue={value}>{monthsAround(around, value).map((m) => <option key={m} value={m}>{monthName(m)}</option>)}</select>;
}

/** Absent days, bonus and cuts of one month. */
export function SalaryForm({ p, month }: { p: Pay; month: string }) {
  const { tr } = useUi();
  return <ActionForm action={editPayroll} submit={tr('Save changes')}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="month" value={month} /><SalaryFields p={p} /></ActionForm>;
}
function SalaryFields({ p }: { p: Pay }) {
  const { tr, tk } = useUi();
  const [v, setV] = useState({ absent: p.absent ? String(p.absent) : '', bonus: p.bonus ? String(p.bonus) : '', cut: p.cut ? String(p.cut) : '' });
  const away = Math.round((p.base / 30) * typed(v.absent)), net = p.base + typed(v.bonus) - away - typed(v.cut);
  const box = (k: keyof typeof v, label: string) => <label>{label}<input name={k} inputMode="decimal" autoComplete="off" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>;
  return <div className="fields three">
    {box('absent', tr('Absent days'))}{box('bonus', tr('Bonus'))}{box('cut', tr('Other deduction'))}
    <label className="wide">{tr('Note')}{' '}<span className="hint">{tr('if any')}</span><input name="note" maxLength={300} autoComplete="off" defaultValue={p.note ?? ''} /></label>
    <PayWayFields row={p} />
    <table className="sums wide"><tbody><tr><td>{tr('Monthly salary')}</td><td className="num">{tk(p.base)}</td></tr>{away > 0 && <tr><td>{tr('Cut for absent days')}</td><td className="num">{tk(-away)}</td></tr>}<tr className="strong"><td>{tr('Net pay')}</td><td className={`num ${net < 0 ? 'bad' : ''}`}>{tk(net)}</td></tr>{p.taken > 0 && <><tr><td>{tr('Already taken')}</td><td className="num">{tk(-p.taken)}</td></tr><tr className="strong"><td>{tr('Left to pay')}</td><td className="num">{tk(Math.max(0, net - p.taken))}</td></tr></>}</tbody></table>
  </div>;
}

/** Everyone of the month. The CEO ticks who was paid. */
export function PayrollList({ rows, month, today, ceo, edit }: { rows: Pay[]; month: string; today: string; ceo: boolean; edit: boolean }) {
  const { tr, num, tk, day, monthName } = useUi();
  const [on, setOn] = useState<number[]>([]);
  const open = rows.filter((r) => !r.paid_on), picked = open.filter((r) => on.includes(r.id)), sum = picked.reduce((a, r) => a + r.left, 0);
  const pay = (list: Pay[]) => { const all = list.reduce((a, r) => a + r.left, 0), bank = list.filter((r) => r.method === 'bank' && r.left > 0), byBank = bank.reduce((a, r) => a + r.left, 0); return <ActionForm action={payPayroll} submit={tr('Tick as paid')} onDone={() => setOn([])}>
    <input type="hidden" name="month" value={month} />{list.map((r) => <input key={r.id} type="hidden" name="item_id" value={r.id} />)}
    <div className="fields"><div className="result"><span>{list.length === 1 ? list[0].name : tr('{n} people', { n: num(list.length) })}</span><b>{tk(all)}</b></div>
      <label className="wide">{tr('Paid on')}<input type="date" name="date" required defaultValue={today} /></label>
      {bank.length > 0 && <div className="wide bankbox"><b>{tr('Bank transfer')}: {tk(byBank)}</b>{bank.map((r) => <p key={r.id}>{[list.length > 1 && r.name, r.bank_name, r.bank_branch, r.account_name, r.account_no].filter(Boolean).join(', ')}{list.length > 1 && `: ${tk(r.left)}`}</p>)}<p className="small muted">{tr('A bank transfer is not written in the cash book, because the cash in hand stays the same.')}</p></div>}
      {all > byBank ? <>{byBank > 0 && <b className="wide">{tr('Cash')}: {tk(all - byBank)}</b>}<label className="check wide"><input type="checkbox" name="cash" defaultChecked />{tr('The money came from the cash book')}</label><p className="wide small muted">{tr('It is written in the cash book by itself. Switch this off if you paid it yourself, outside the cash book.')}</p></> : all === 0 && <p className="wide small muted">{tr('Everything was already taken, so nothing more is written in the cash book.')}</p>}</div></ActionForm>; };
  return <>
    {ceo && open.length > 0 && <div className="choice noprint"><label className="tickall"><input type="checkbox" className="tickbox flat" checked={picked.length === open.length} onChange={(e) => setOn(e.target.checked ? open.map((r) => r.id) : [])} />{tr('Tick all unpaid')}</label><b>{picked.length ? `${tr('{n} chosen', { n: num(picked.length) })}, ${tk(sum)}` : ''}</b>
      {picked.length > 0 && <><Popup label={tr('Mark as paid')} title={tr('Salary paid')} sub={monthName(month)} icon={<Check size={18} aria-hidden />}>{pay(picked)}</Popup><button type="button" className="x" aria-label={tr('Choose nothing')} onClick={() => setOn([])}><X size={18} aria-hidden /></button></>}</div>}
    <ul className="paylist">{rows.map((r) => <li key={r.id} className={r.paid_on ? 'paid' : on.includes(r.id) ? 'on' : ''}>
      {ceo && !r.paid_on && <input type="checkbox" className="tickbox flat noprint" aria-label={tr('Choose {name}', { name: r.name })} checked={on.includes(r.id)} onChange={(e) => setOn(e.target.checked ? [...on, r.id] : on.filter((x) => x !== r.id))} />}
      {ceo && r.paid_on && <span className="ticked" aria-hidden><Check size={16} strokeWidth={3} /></span>}
      <Avatar name={r.name} size={52} />
      <div className="payer"><b>{r.name}</b><span>{r.designation && <span className="badge info">{r.designation}</span>}<span className={`badge ${r.paid_on ? 'good' : 'warn'}`}>{r.paid_on ? tr('Paid on {d}', { d: day(r.paid_on) }) : tr('Not paid')}</span><span className="badge plainbadge">{r.method === 'bank' ? <Landmark size={14} aria-hidden /> : <Banknote size={14} aria-hidden />}{r.method === 'bank' ? tr('Bank transfer') : tr('Cash')}</span></span>
        <small>{[`${tr('Salary')} ${tk(r.base)}`, r.bonus > 0 && `${tr('Bonus')} ${tk(r.bonus)}`, r.absent > 0 && `${tr('Absent {n} days', { n: num(r.absent) })} ${tk(-r.absent_cut)}`, r.cut > 0 && `${tr('Deduction')} ${tk(-r.cut)}`, r.note].filter(Boolean).join(', ')}</small></div>
      <div className="paynet"><small>{tr('Net pay')}</small><strong>{tk(r.net)}</strong>{r.taken > 0 && <small>{tr('already taken {a}', { a: tk(r.taken) })}</small>}{r.paid_on ? <small>{tr('paid {a}', { a: tk(r.paid ?? 0) })}</small> : r.taken > 0 && <small className="strong">{r.ahead > 0 ? tr('{a} too much, counts next month', { a: tk(r.ahead) }) : tr('left {a}', { a: tk(r.left) })}</small>}</div>
      <div className="acts noprint">{ceo && !r.paid_on && <Popup label={tr('Paid')} title={tr('Salary paid')} sub={monthName(month)} look="link plain okbtn" icon={<Check size={16} aria-hidden />}>{pay([r])}</Popup>}{edit && !r.paid_on && <Popup label={tr('Edit')} title={r.name} sub={monthName(month)} look="link plain"><SalaryForm p={r} month={month} /></Popup>}<Link className="chip" href={link('/payroll/slip', { m: month, ids: r.id })}><Printer size={15} aria-hidden />{tr('Slip')}</Link>{edit && <Popup label={tr('Details')} title={r.name} look="link plain"><StaffForm row={r} month={month} /></Popup>}
        {ceo && r.paid_on && <ActionForm action={undoPayroll} submit={tr('Undo')} link confirm={tr('Take back the tick for {name}? The payment is removed from the khata too.', { name: r.name })}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="month" value={month} /></ActionForm>}</div>
    </li>)}</ul>
  </>;
}
