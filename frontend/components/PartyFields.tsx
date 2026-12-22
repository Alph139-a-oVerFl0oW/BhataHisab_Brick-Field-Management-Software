import { PARTY_TYPES } from '@/lib/constants';
import { ui } from '@/lib/ui';
export async function PartyFields({ initial = {} }: { initial?: { id?: number; name?: string; type?: string; phone?: string | null; place?: string | null; terms?: string | null; active?: boolean } }) {
  const { tr } = await ui();
  return (
  <div className="fields">{initial.id && <input type="hidden" name="id" value={initial.id} />}
    <label className="wide">{tr('Name')}<input name="name" required defaultValue={initial.name} maxLength={120} /></label>
    <label className="wide">{tr('Work')}<select name="type" defaultValue={initial.type}>{Object.entries(PARTY_TYPES).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label>
    <label>{tr('Phone')}<input name="phone" type="tel" defaultValue={initial.phone ?? ''} maxLength={30} /></label>
    <label>{tr('Place')}<input name="place" defaultValue={initial.place ?? ''} /></label>
    <label className="wide">{tr('Agreed rate or terms')}<textarea name="terms" defaultValue={initial.terms ?? ''} maxLength={1000} /></label>
    {initial.id && <label className="wide">{tr('Status')}<select name="active" defaultValue={initial.active === false ? 'no' : 'yes'}><option value="yes">{tr('Active')}</option><option value="no">{tr('Not active')}</option></select></label>}</div>
);
}
