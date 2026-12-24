import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, getSettings, requireUser } from '@/lib/api';
import { ActionForm } from '@/components/ActionForm';
import { saveCategory, saveSeason, saveSettings } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Settings') });
export default async function Settings() {
  const { tr, num, day } = await ui();
  await requireUser(['ceo']);
  const [co, { categories: cats, seasons, smsReady }] = await Promise.all([getSettings(), get<{ categories: { id: string; name: string; kind: string; active: boolean }[]; smsReady: boolean; seasons: { id: number; name: string; start_date: string; end_date: string }[] }>('settings')]);
  return (
    <div className="stack"><h1>{tr('Settings')}</h1>
      <div className="two">
        <section className="sheet"><h2>{tr('Company')}</h2><ActionForm action={saveSettings} submit={tr('Save settings')} keep><div className="fields"><label className="wide">{tr('Company name')}{' '}<span className="hint">{tr('printed on challans and statements')}</span><input name="company" required defaultValue={co.company} /></label><label className="wide">{tr('Address')}<input name="address" defaultValue={co.address} /></label><label className="wide">{tr('Phone')}<input name="phone" defaultValue={co.phone} /></label><label className="wide">{tr('Brick types')}{' '}<span className="hint">{tr('one on each line')}</span><textarea name="brick_types" rows={6} defaultValue={co.brickTypes.join('\n')} /></label><label className="wide">{tr('SMS reminder message')}{' '}<span className="hint">{tr('{name}, {company} and {due} are filled in by themselves')}</span><textarea name="sms_template" rows={3} required maxLength={500} defaultValue={co.smsTemplate} /></label><p className="wide small muted">{smsReady ? tr('SMS service is connected.') : tr('SMS service is not connected. Reminders can still be sent from your own phone.')}</p></div></ActionForm></section>
        <section className="sheet"><h2>{tr('Users & access')}</h2><p style={{ marginBottom: 14 }}>{tr('Create accounts for your team, give each person a role, and choose which pages they can open.')}</p><Link className="btn" href="/users">{tr('Open users')}</Link></section>
        <section className="sheet"><h2>{tr('Old khata')}</h2><p style={{ marginBottom: 14 }}>{tr('Only for bringing in records from before you used this app.')}</p><Link className="btn quiet" href="/import">{tr('Open the old khata')}</Link></section>
      </div>
      <section className="sheet"><h2>{tr('Seasons')}</h2><p className="muted small">{tr('Each season has its own accounts. Balances, cash and unsold bricks carry over by themselves.')}</p>
        <ActionForm action={saveSeason} submit={tr('Add season')} quiet><div className="fields many"><label>{tr('Season name')}<input name="name" required maxLength={40} placeholder="2027-28" /></label><label>{tr('First day')}<input type="date" name="start_date" required /></label><label>{tr('Last day')}<input type="date" name="end_date" required /></label></div></ActionForm>
        {seasons.map((s) => <details key={s.id} style={{ marginTop: 12 }}><summary style={{ cursor: 'pointer' }}>{s.name}: {day(s.start_date)} – {day(s.end_date)}</summary><ActionForm action={saveSeason} submit={tr('Save')} quiet keep><input type="hidden" name="id" value={s.id} /><div className="fields many"><label>{tr('Season name')}<input name="name" required defaultValue={s.name} /></label><label>{tr('First day')}<input type="date" name="start_date" required defaultValue={s.start_date} /></label><label>{tr('Last day')}<input type="date" name="end_date" required defaultValue={s.end_date} /></label></div></ActionForm></details>)}</section>
      <section className="sheet"><h2>{tr('Categories')}</h2><p className="muted small">{tr('Rename a category, or hide one you don’t use. Old entries keep their category.')}</p>
        <ActionForm action={saveCategory} submit={tr('Add category')} quiet><div className="fields"><label>{tr('New category')}<input name="name" required maxLength={60} /></label><label>{tr('Used for')}<select name="kind"><option value="out">{tr('Money spent')}</option><option value="in">{tr('Money received')}</option></select></label></div></ActionForm>
        {(['out', 'in'] as const).map((k) => <details key={k} style={{ marginTop: 16 }}><summary style={{ cursor: 'pointer' }} className="strong">{k === 'out' ? tr('Money spent') : tr('Money received')} ({num(cats.filter((c) => c.kind === k).length)})</summary>{cats.filter((c) => c.kind === k).map((c) => <ActionForm key={c.id} action={saveCategory} submit={tr('Save')} quiet keep className="row"><input type="hidden" name="id" value={c.id} /><input name="name" required defaultValue={c.name} aria-label={tr('Category name')} style={{ width: 260 }} /><label className="check"><input type="checkbox" name="active" defaultChecked={c.active} />{' '}{tr('In use')}</label></ActionForm>)}</details>)}</section>
    </div>
  );
}
