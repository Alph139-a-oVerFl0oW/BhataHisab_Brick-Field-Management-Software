'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { Cards } from './Cards';
import { Popup } from './Window';
import { savePromise, sendSms } from '@/app/actions';

export type Due = { id: number; name: string; phone: string | null; place: string | null; since: string; due: number; n: number; waiting: number; advance: number; pay_on: string | null; due_note: string | null; mobile: string | null; message: string; reminded: string | null };

export function DueList({ rows, ready, office, people, today, empty }: { rows: Due[]; ready: boolean; office: boolean; people: boolean; today: string; empty: string }) {
  const { tr, digits, num, tk, day } = useUi();
  const [on, setOn] = useState<number[]>([]);
  const can = rows.filter((r) => r.mobile);
  return (
    <div className="sheet">
      <Cards>
        <thead><tr>{ready && <th className="noprint"><input type="checkbox" aria-label={tr('Choose all')} checked={can.length > 0 && on.length === Math.min(30, can.length)} onChange={(e) => setOn(e.target.checked ? can.slice(0, 30).map((r) => r.id) : [])} /></th>}<th>{tr('No')}</th><th>{tr('Customer')}</th><th>{tr('Phone')}</th><th>{tr('Due since')}</th><th className="num">{tr('Challans')}</th><th className="num">{tr('Bricks to get')}</th><th className="num">{tr('Due')}</th><th>{tr('Will pay on')}</th><th className="noprint" /></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}>
            {ready && <td className="noprint"><input type="checkbox" aria-label={r.name} disabled={!r.mobile} checked={on.includes(r.id)} onChange={(e) => setOn((x) => (e.target.checked ? [...x, r.id].slice(0, 30) : x.filter((i) => i !== r.id)))} /></td>}
            <td>{digits(r.id)}</td>
            <td>{people ? <Link href={`/parties/${r.id}`}>{r.name}</Link> : r.name}{r.place && <span className="sub">{r.place}</span>}{r.due_note && <span className="sub">{r.due_note}</span>}</td>
            <td>{r.phone ? (r.mobile ? <a href={`tel:+${r.mobile}`}>{r.phone}</a> : <span className="bad">{r.phone}</span>) : people && office ? <Link href={`/parties/${r.id}`}>{tr('Add phone')}</Link> : ''}</td>
            <td>{day(r.since)}</td><td className="num">{num(r.n)}</td><td className="num">{num(r.waiting || null)}</td><td className="num strong">{tk(r.due)}{r.advance > 0 && <span className="sub">{tr('{a} in advance', { a: tk(r.advance) })}</span>}</td>
            <td>{r.pay_on && <span className={r.pay_on < today ? 'late' : ''}>{day(r.pay_on)}</span>}{r.reminded && <span className="sub">{tr('SMS sent {d}', { d: day(r.reminded.slice(0, 10)) })}</span>}</td>
            <td className="noprint"><span className="acts">{office && <Link className="chip" href={`/dues/collect?party=${r.id}`}>{tr('Collect')}</Link>}
              {office && <Popup label={tr('Date & note')} title={r.name} look="link plain"><ActionForm action={savePromise} submit={tr('Save')}><input type="hidden" name="party_id" value={r.id} /><div className="fields"><label className="wide">{tr('Will pay on')}<input type="date" name="pay_on" defaultValue={r.pay_on ?? ''} /></label><label className="wide">{tr('Note')}<input name="due_note" defaultValue={r.due_note ?? ''} maxLength={300} /></label></div></ActionForm></Popup>}
              {r.mobile && <a className="chip" href={`sms:+${r.mobile}?body=${encodeURIComponent(r.message)}`}>{tr('Text from this phone')}</a>}</span></td>
          </tr>))}
          {!rows.length && <tr><td colSpan={10} className="empty">{empty}</td></tr>}</tbody>
      </Cards>
      {ready && on.length > 0 && <ActionForm action={sendSms} submit={tr('Send SMS to {n} customers', { n: num(on.length) })} confirm={tr('Send a reminder SMS to {n} customers? Each SMS costs money.', { n: num(on.length) })} className="noprint">{on.map((i) => <input key={i} type="hidden" name="item_id" value={i} />)}</ActionForm>}
    </div>
  );
}
