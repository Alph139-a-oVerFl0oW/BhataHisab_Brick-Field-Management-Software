'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { sendSms } from '@/app/actions';

export type Due = { id: number; name: string; phone: string | null; place: string | null; since: string; due: number; n: number; mobile: string | null; message: string; reminded: string | null };

export function DueList({ rows, ready }: { rows: Due[]; ready: boolean }) {
  const { tr, num, tk, day } = useUi();
  const [on, setOn] = useState<number[]>([]);
  const can = rows.filter((r) => r.mobile);
  return (
    <div className="sheet">
      <div className="scroll"><table>
        <thead><tr>{ready && <th><input type="checkbox" aria-label={tr('Choose all')} checked={can.length > 0 && on.length === Math.min(30, can.length)} onChange={(e) => setOn(e.target.checked ? can.slice(0, 30).map((r) => r.id) : [])} /></th>}<th>{tr('Customer')}</th><th>{tr('Phone')}</th><th>{tr('Due since')}</th><th className="num">{tr('Challans')}</th><th className="num">{tr('Due')}</th><th className="noprint">{tr('Reminder')}</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}>
            {ready && <td><input type="checkbox" aria-label={r.name} disabled={!r.mobile} checked={on.includes(r.id)} onChange={(e) => setOn((x) => (e.target.checked ? [...x, r.id].slice(0, 30) : x.filter((i) => i !== r.id)))} /></td>}
            <td><Link href={`/parties/${r.id}`}>{r.name}</Link>{r.place && <span className="sub">{r.place}</span>}</td>
            <td>{r.phone ? (r.mobile ? <a href={`tel:+${r.mobile}`}>{r.phone}</a> : <span className="bad">{r.phone}</span>) : <Link href={`/parties/${r.id}`}>{tr('Add phone')}</Link>}</td>
            <td>{day(r.since)}</td><td className="num">{num(r.n)}</td><td className="num strong">{tk(r.due)}</td>
            <td className="noprint">{r.mobile && <a href={`sms:+${r.mobile}?body=${encodeURIComponent(r.message)}`}>{tr('Text from this phone')}</a>}{r.reminded && <span className="sub">{tr('SMS sent {d}', { d: day(r.reminded.slice(0, 10)) })}</span>}</td>
          </tr>))}
          {!rows.length && <tr><td colSpan={7} className="empty">{tr('No customer owes money.')}</td></tr>}</tbody>
        <tfoot><tr><td colSpan={ready ? 5 : 4}>{tr('Total')}</td><td className="num">{tk(rows.reduce((a, r) => a + r.due, 0))}</td><td className="noprint" /></tr></tfoot>
      </table></div>
      {ready && on.length > 0 && <ActionForm action={sendSms} submit={tr('Send SMS to {n} customers', { n: num(on.length) })} confirm={tr('Send a reminder SMS to {n} customers? Each SMS costs money.', { n: num(on.length) })} className="noprint">{on.map((i) => <input key={i} type="hidden" name="item_id" value={i} />)}</ActionForm>}
    </div>
  );
}
