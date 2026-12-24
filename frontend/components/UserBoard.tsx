'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { Avatar } from './Avatar';
import { Photo } from './Photo';
import { deleteShift, deleteUser, saveCredentials, saveShift, saveUser } from '@/app/actions';
import type { Role } from '@/lib/constants';
import { PAGES, PAGE_GROUPS, USUAL, type Page } from '@/lib/access';

export type Person = { id: number; name: string; username: string; role: Role; active: boolean; designation: string | null; phone: string | null; joined_on: string | null; shift_id: number | null; weekends: string; photo: string | null; access?: Page[]; custom?: boolean };
export type Shift = { id: number; name: string; start_time: string; end_time: string };
type Open = { kind: 'user' | 'login'; user?: Person } | { kind: 'shift'; shift?: Shift } | null;

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ROLES: [Role, string][] = [
  ['manager', 'Manager: daily work and money'], ['accountant', 'Accountant: all accounts and profit'], ['employee', 'Employee: field work only'],
];

export function UserBoard({ users, shifts, me }: { users: Person[]; shifts: Shift[]; me: number }) {
  const { tr, num, digits } = useUi();
  const [open, setOpen] = useState<Open>(null);
  const [note, setNote] = useState('');
  const done = (m?: string) => { setOpen(null); setNote(m ?? ''); };
  const show = (o: Open) => { setNote(''); setOpen(o); };
  const time = (t: string) => { const [h, m] = t.split(':').map(Number); return `${digits(h % 12 || 12)}:${digits(String(m).padStart(2, '0'))} ${tr(h < 12 ? 'AM' : 'PM')}`; };
  const off = (w: string) => w.split(',').filter(Boolean).map((d) => tr(DAYS[Number(d)])).join(', ') || tr('None');
  return (
    <div className="stack">
      <div className="head"><div><h1>{tr('Users & access')}</h1><p>{tr('Create accounts for your team, give each person a role, and choose which pages they can open.')}</p></div>
        <button className="btn" onClick={() => show({ kind: 'user' })}>{tr('Create new user')}</button></div>
      <p role="status" className="msg ok" hidden={!note}>{note}</p>
      <section className="sheet">
        <h2>{tr('Users')} ({num(users.length)})</h2>
        <ul className="people">{users.map((u) => {
          const shift = shifts.find((s) => s.id === u.shift_id);
          return (
            <li key={u.id} className={u.active ? '' : 'off'}>
              <Avatar name={u.name} photo={u.photo} size={48} />
              <div className="who"><b>{u.name}</b>{u.id === me && ` (${tr('you')})`}<span>{u.designation || tr('No designation')}</span></div>
              <div><span className={`role ${u.role}`}>{tr(u.role)}</span>{!u.active && <span className="role gone">{tr('access off')}</span>}<span className="sub">{u.role === 'ceo' ? tr('Opens everything') : tr('Opens {n} of {all} pages', { n: num((u.access ?? USUAL[u.role]).length), all: num(PAGES.length) })}</span></div>
              <div className="detail"><span>{u.username}</span>{u.phone && <a href={`tel:${u.phone}`}>{u.phone}</a>}</div>
              <div className="detail"><span>{shift ? tr(shift.name) : tr('No shift')}</span><span className="muted">{tr('Weekly off')}: {off(u.weekends)}</span></div>
              <div className="do">
                <button className="btn quiet" onClick={() => show({ kind: 'user', user: u })}>{u.role === 'ceo' ? tr('Edit') : tr('Edit & access')}</button>
                <button className="btn quiet" onClick={() => show({ kind: 'login', user: u })}>{tr('Sign-in details')}</button>
                {u.id !== me && <ActionForm action={deleteUser} submit={tr('Remove')} link onDone={done} confirm={tr('Remove {name}? They can’t sign in any more. Everything they recorded stays.', { name: u.name })}><input type="hidden" name="id" value={u.id} /></ActionForm>}
              </div>
            </li>);
        })}</ul>
      </section>
      <section className="sheet">
        <div className="head" style={{ marginBottom: 12 }}><h2>{tr('Shifts')}</h2><button className="btn quiet" onClick={() => show({ kind: 'shift' })}>{tr('New shift')}</button></div>
        <div className="scroll"><table><thead><tr><th>{tr('Shift')}</th><th>{tr('Time')}</th><th className="num">{tr('People')}</th><th /></tr></thead><tbody>{shifts.map((s) => (
          <tr key={s.id}><td>{tr(s.name)}</td><td>{time(s.start_time)} – {time(s.end_time)}{s.end_time <= s.start_time && <span className="sub">{tr('ends the next day')}</span>}</td><td className="num">{num(users.filter((u) => u.shift_id === s.id).length)}</td>
            <td><div className="row" style={{ justifyContent: 'flex-end' }}><button className="link plain" onClick={() => show({ kind: 'shift', shift: s })}>{tr('Edit')}</button><ActionForm action={deleteShift} submit={tr('Delete')} link confirm={tr('Delete {what}? This can’t be undone.', { what: tr(s.name) })}><input type="hidden" name="id" value={s.id} /></ActionForm></div></td></tr>))}
          {!shifts.length && <tr><td colSpan={4} className="empty">{tr('No shifts yet.')}</td></tr>}</tbody></table></div>
      </section>

      {open?.kind === 'user' && <Dialog title={open.user ? tr('Edit {name}', { name: open.user.name }) : tr('Create new user')} close={() => setOpen(null)}><UserForm user={open.user} shifts={shifts} me={me} done={done} /></Dialog>}
      {open?.kind === 'login' && open.user && <Dialog title={tr('Sign-in details of {name}', { name: open.user.name })} close={() => setOpen(null)}>
        <p className="muted" style={{ marginBottom: 14 }}>{tr('Passwords are stored in a form nobody can read, so the old one can’t be shown. Set a new one here if it was forgotten.')}</p>
        <ActionForm action={saveCredentials} submit={tr('Save sign-in details')} keep onDone={done}><input type="hidden" name="id" value={open.user.id} /><div className="fields"><label className="wide">{tr('Username or email')}<input name="username" required defaultValue={open.user.username} autoCapitalize="none" autoComplete="off" /></label><Password label={tr('New password')} hint={tr('or leave empty')} /></div></ActionForm></Dialog>}
      {open?.kind === 'shift' && <Dialog title={open.shift ? tr('Edit {name}', { name: tr(open.shift.name) }) : tr('New shift')} close={() => setOpen(null)}>
        <ActionForm action={saveShift} submit={tr('Save shift')} keep onDone={done}>{open.shift && <input type="hidden" name="id" value={open.shift.id} />}<div className="fields"><label className="wide">{tr('Shift name')}<input name="name" required maxLength={60} defaultValue={open.shift?.name} /></label><label>{tr('Starts')}<input type="time" name="start_time" required defaultValue={open.shift?.start_time} /></label><label>{tr('Ends')}<input type="time" name="end_time" required defaultValue={open.shift?.end_time} /></label></div></ActionForm></Dialog>}
    </div>
  );
}

function UserForm({ user, shifts, me, done }: { user?: Person; shifts: Shift[]; me: number; done: (m?: string) => void }) {
  const { tr } = useUi();
  const off = user ? user.weekends.split(',') : ['5'];
  const [role, setRole] = useState<Role>(user?.role ?? 'employee'), [pages, setPages] = useState<Page[]>(user?.access ?? USUAL[user?.role ?? 'employee']);
  return (
    <ActionForm action={saveUser} submit={user ? tr('Save changes') : tr('Create user')} keep onDone={done}>
      {user && <input type="hidden" name="id" value={user.id} />}
      <div className="fields">
        <Photo name={user?.name} value={user?.photo} />
        <label>{tr('Full name')}<input name="name" required maxLength={120} defaultValue={user?.name} /></label>
        <label>{tr('Phone')}<input name="phone" type="tel" maxLength={30} defaultValue={user?.phone ?? ''} /></label>
        {!user && <><label className="wide">{tr('Username or email')}<input name="username" required autoCapitalize="none" autoComplete="off" maxLength={80} /></label><Password label={tr('Password')} hint={tr('8 characters or more')} required /></>}
        {user?.role === 'ceo' ? <label className="wide">{tr('Role')}<input type="hidden" name="role" value="ceo" /><input disabled value={tr('CEO: everything')} /></label> : <>
          <label className="wide">{tr('Role')}<select name="role" value={role} onChange={(e) => { const r = e.target.value as Role; setRole(r); setPages(USUAL[r]); }}>{ROLES.map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label>
          <fieldset className="wide access"><legend>{tr('Pages this person can open')}</legend>
            <p className="muted small">{role === 'employee' ? tr('Employees can write production, deliveries, materials and team counts. Any other page you tick, they can only look at.') : tr('They can write and correct on every page you tick.')}</p>
            {PAGE_GROUPS.map(([g, list]) => <div key={g}><span className="group">{tr(g)}</span><div className="days">{list.map(([k, v]) => <label key={k}><input type="checkbox" name="item_access" value={k} checked={pages.includes(k)} onChange={(e) => setPages(e.target.checked ? [...pages, k] : pages.filter((p) => p !== k))} /><span>{tr(v)}</span></label>)}</div></div>)}
            <div className="row small"><button type="button" className="link plain" onClick={() => setPages(USUAL[role])}>{tr('Usual pages for this role')}</button><button type="button" className="link plain" onClick={() => setPages(PAGES)}>{tr('Tick all')}</button><button type="button" className="link plain" onClick={() => setPages([])}>{tr('Untick all')}</button></div>
          </fieldset></>}
        <label>{tr('Designation')}<input name="designation" maxLength={120} defaultValue={user?.designation ?? ''} /></label>
        <label>{tr('Joined on')}<input type="date" name="joined_on" defaultValue={user?.joined_on ?? ''} /></label>
        <label className={user && user.id !== me ? undefined : 'wide'}>{tr('Shift')}<select name="shift_id" defaultValue={user?.shift_id ?? ''}><option value="">{tr('No shift')}</option>{shifts.map((s) => <option key={s.id} value={s.id}>{tr(s.name)}</option>)}</select></label>
        {user && user.id !== me && <label>{tr('Access')}<select name="active" defaultValue={user.active ? 'yes' : 'no'}><option value="yes">{tr('Can sign in')}</option><option value="no">{tr('Blocked for now')}</option></select></label>}
        <fieldset className="wide days"><legend>{tr('Weekly off')}</legend>{[6, 0, 1, 2, 3, 4, 5].map((d) => <label key={d}><input type="checkbox" name="item_weekend" value={d} defaultChecked={off.includes(String(d))} /><span>{tr(DAYS[d])}</span></label>)}</fieldset>
      </div>
    </ActionForm>
  );
}

/** Shown as typed, so the CEO can pass it on. "Make one" fills in a strong password. */
function Password({ label, hint, required }: { label: string; hint: string; required?: boolean }) {
  const { tr } = useUi();
  const [v, setV] = useState('');
  const make = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint32Array(12)); setV([...r].map((n) => a[n % a.length]).join('').replace(/(.{4})(.{4})/, '$1-$2-')); };
  return <div className="wide pass"><label>{label}{' '}<span className="hint">{hint}</span><input name="password" value={v} onChange={(e) => setV(e.target.value)} minLength={8} maxLength={72} required={required} autoComplete="off" autoCapitalize="none" spellCheck={false} /></label><button type="button" className="btn quiet" onClick={make}>{tr('Make one')}</button></div>;
}

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const { tr } = useUi();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} onClose={close} aria-label={title}><div className="head"><h2>{title}</h2><button type="button" className="btn quiet" onClick={() => ref.current?.close()}>{tr('Close')}</button></div>{children}</dialog>;
}
