'use client';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { savePhone } from '@/app/actions';

export type PhoneRow = { id: number; name: string; place: string | null; job: string | null; phone: string };
export function PhoneForm({ row }: { row?: PhoneRow }) {
  const { tr } = useUi();
  return <ActionForm action={savePhone} submit={row ? tr('Save changes') : tr('Save number')} clear={!row}><div className="fields">
    {row && <input type="hidden" name="id" value={row.id} />}
    <label className="wide">{tr('Name')}<input name="name" required maxLength={120} autoComplete="off" defaultValue={row?.name} /></label>
    <label>{tr('Phone number')}<input name="phone" type="tel" required maxLength={30} autoComplete="off" defaultValue={row?.phone} placeholder="01XXXXXXXXX" /></label>
    <label>{tr('Occupation')}<input name="job" maxLength={80} autoComplete="off" defaultValue={row?.job ?? ''} placeholder={tr('for example: mechanic, driver')} /></label>
    <label className="wide">{tr('Address')}<input name="place" maxLength={300} autoComplete="off" defaultValue={row?.place ?? ''} /></label>
  </div></ActionForm>;
}
