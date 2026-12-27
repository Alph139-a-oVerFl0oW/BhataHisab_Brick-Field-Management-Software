'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { latinDigits } from '@/lib/format';
import { saveCustomer } from '@/app/actions';

type Customer = { id: number; name: string; phone: string | null; place: string | null; terms: string | null; prev: number };
/** A customer, with what they owed before this app was used. */
export function CustomerForm({ row }: { row?: Customer }) {
  const { tr } = useUi();
  return <ActionForm action={saveCustomer} submit={row ? tr('Save changes') : tr('Save customer')} clear={!row}><Fields row={row} /></ActionForm>;
}
function Fields({ row }: { row?: Customer }) {
  const { tr, digits } = useUi();
  const [phone, setPhone] = useState(row?.phone ?? ''), n = latinDigits(phone).replace(/\D/g, '').replace(/^88(?=01)/, '').length;
  return (
    <div className="fields">
      {row && <input type="hidden" name="id" value={row.id} />}
      <label className="wide">{tr('Name')}<input name="name" required maxLength={120} autoComplete="off" defaultValue={row?.name} placeholder={tr('Full name of the customer')} /></label>
      <label className="wide">{tr('Address')}<input name="place" maxLength={300} autoComplete="off" defaultValue={row?.place ?? ''} placeholder={tr('Village, thana, district')} /></label>
      <label><span className="labelrow"><span>{tr('Phone')}</span><span className={n === 11 ? 'found' : 'hint'}>{digits(n)}/{digits(11)}</span></span><input name="phone" type="tel" maxLength={30} autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" /></label>
      <label>{tr('Previous due')}<input name="previous" inputMode="decimal" autoComplete="off" defaultValue={row?.prev || ''} placeholder={tr('owed before this app')} /></label>
      <label className="wide">{tr('Reference or note')}{' '}<span className="hint">{tr('if any')}</span><textarea name="note" maxLength={1000} defaultValue={row?.terms ?? ''} /></label>
    </div>
  );
}
