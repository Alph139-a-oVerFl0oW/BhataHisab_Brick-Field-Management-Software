import { ui } from '@/lib/ui';
import { requireUser } from '@/lib/api';
import { ActionForm } from '@/components/ActionForm';
import { Avatar } from '@/components/Avatar';
import { changePassword } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('My account') });
export default async function Account() {
  const [{ tr }, me] = await Promise.all([ui(), requireUser()]);
  return (
    <div className="stack" style={{ maxWidth: 560 }}><h1>{tr('My account')}</h1>
      <section className="sheet row"><Avatar name={me.name} photo={me.photo} size={72} /><div><h2>{me.name}</h2><p>{[me.designation, tr(me.role)].filter(Boolean).join(', ')}</p><p className="muted">{me.username}</p></div></section>
      <section className="sheet"><h2>{tr('Change password')}</h2><ActionForm action={changePassword} submit={tr('Change password')}><div className="fields"><label className="wide">{tr('Current password')}<input name="current" type="password" required autoComplete="current-password" /></label><label className="wide">{tr('New password')}{' '}<span className="hint">{tr('8 characters or more')}</span><input name="password" type="password" minLength={8} required autoComplete="new-password" /></label></div></ActionForm></section>
    </div>
  );
}
