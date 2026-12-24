import { ui } from '@/lib/ui';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ActionForm } from '@/components/ActionForm';
import { setup } from '@/app/actions';
import { backendUrl, call } from '@/lib/api';

export const generateMetadata = async () => ({ title: (await ui()).tr('First-time setup') });
export default async function Setup() {
  const { tr } = await ui();
  await connection();
  if (!backendUrl()) return <><h1>{tr('Connect the backend')}</h1><p style={{ marginTop: 10 }}>{tr('In Vercel, open Settings, then Environment Variables. Add BACKEND_URL with the address of your PHP backend, such as https://api.yourdomain.com. Then redeploy and open this page again.')}</p></>;
  const status = await call('status', { open: true }).catch(() => null);
  if (status?.data.ready) redirect('/login');
  if (!status || status.status >= 400) return <><h1>{tr('The backend is not ready')}</h1><p style={{ marginTop: 10 }}>{tr('{url} does not answer correctly. Check that the address opens, that the subdomain points to the public folder, and that the database details in its .env file are right.', { url: backendUrl() })}</p></>;
  return <><h1>{tr('Create the CEO account')}</h1><p className="muted" style={{ marginTop: 6 }}>{tr('This also prepares the database. It works only once.')}</p><ActionForm action={setup} submit={tr('Create account')} keep>
    <label>{tr('Setup code')}{' '}<span className="hint">{tr('SETUP_CODE from the backend .env file')}</span><input name="code" required autoComplete="off" /></label>
    <label>{tr('Company name')}<input name="company" defaultValue="M/S New Bricks" /></label>
    <label>{tr('Your name')}<input name="name" required autoComplete="name" /></label>
    <label>{tr('Email or username')}<input name="username" required autoComplete="username" autoCapitalize="none" /></label>
    <label>{tr('Password')}{' '}<span className="hint">{tr('8 characters or more')}</span><input name="password" type="password" minLength={8} required autoComplete="new-password" /></label>
  </ActionForm></>;
}
