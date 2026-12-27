'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { saveTask } from '@/app/actions';

export type Task = { id: number; text: string; date: string; repeats: string | null; user_id: number | null; person: string | null; user: string | null; on: string };
export const REPEATS: Record<string, string> = { daily: 'Every day', weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' };

export function TaskForm({ row, users, day }: { row?: Task; users: { id: number; name: string }[]; day: string }) {
  const { tr } = useUi();
  return <ActionForm action={saveTask} submit={row ? tr('Save changes') : tr('Add task')} clear={!row}><Fields row={row} users={users} day={day} /></ActionForm>;
}
function Fields({ row, users, day }: { row?: Task; users: { id: number; name: string }[]; day: string }) {
  const { tr } = useUi();
  const [who, setWho] = useState(row?.person ? 'other' : row?.user_id ? String(row.user_id) : '');
  return (
    <div className="fields">
      {row && <input type="hidden" name="id" value={row.id} />}
      <label className="wide">{tr('What has to be done')}<textarea name="text" required maxLength={500} autoFocus defaultValue={row?.text} placeholder={tr('for example: pay the electricity bill')} /></label>
      <label className={who === 'other' ? '' : 'wide'}>{tr('Who does it')}<select name="who" value={who} onChange={(e) => setWho(e.target.value)}><option value="">{tr('Everyone')}</option>{row?.user_id && !users.some((u) => u.id === row.user_id) && <option value={row.user_id}>{row.user}</option>}{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}<option value="other">{tr('Someone else (write the name)')}</option></select></label>
      {who === 'other' && <label>{tr('Name')}<input name="person" required maxLength={120} autoComplete="off" defaultValue={row?.person ?? ''} placeholder={tr('Write the name')} /></label>}
      <label>{tr('Repeats')}<select name="repeats" defaultValue={row?.repeats ?? ''}><option value="">{tr('Only once')}</option>{Object.entries(REPEATS).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label>
      <label>{tr('Date of the task')}<input type="date" name="date" required defaultValue={row?.date ?? day} /></label>
    </div>
  );
}
