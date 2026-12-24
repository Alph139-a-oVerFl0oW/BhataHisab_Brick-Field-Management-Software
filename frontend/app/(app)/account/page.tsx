import Link from 'next/link';
import { ui } from '@/lib/ui';
import { requireUser } from '@/lib/api';
import { ActionForm } from '@/components/ActionForm';
import { ProfileForm } from '@/components/ProfileForm';
import { changePassword } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('My profile') });
export default async function Account() {
  const [{ tr }, me] = await Promise.all([ui(), requireUser()]);
  return (
    <div className="stack" style={{ maxWidth: 640 }}><div><h1>{tr('My profile')}</h1><p>{me.name}, {tr(me.role)}</p></div>
      <section className="sheet"><h2>{tr('Your details')}</h2><ProfileForm me={me} /></section>
      <section className="sheet"><h2>{tr('Change password')}</h2><ActionForm action={changePassword} submit={tr('Change password')}><div className="fields"><label className="wide">{tr('Current password')}<input name="current" type="password" required autoComplete="current-password" /></label><label className="wide">{tr('New password')}{' '}<span className="hint">{tr('8 characters or more')}</span><input name="password" type="password" minLength={8} required autoComplete="new-password" /></label></div></ActionForm></section>
      {me.role === 'ceo' && <p className="muted">{tr('To change the company name, address or phone on challans, open')}{' '}<Link href="/settings">{tr('Settings')}</Link>.</p>}
    </div>
  );
}
