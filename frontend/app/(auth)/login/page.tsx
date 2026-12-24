import { ui } from '@/lib/ui';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ActionForm } from '@/components/ActionForm';
import { login } from '@/app/actions';
import { backendUrl, call } from '@/lib/api';

export const generateMetadata = async () => ({ title: (await ui()).tr('Sign in') });
export default async function Login() {
  const { tr } = await ui();
  await connection();
  if (!backendUrl()) redirect('/setup');
  const ready = await call('status', { open: true }).then((r) => r.data.ready as boolean, () => null);
  return <><h1>{tr('Sign in')}</h1>
    {ready == null && <p className="notice" style={{ marginTop: 14 }}>{tr('The backend server is not answering. Try again in a minute.')}</p>}
    <ActionForm action={login} submit={tr('Sign in')} keep>
      <label>{tr('Email or username')}<input name="username" required autoComplete="username" autoCapitalize="none" /></label>
      <label>{tr('Password')}<input name="password" type="password" required autoComplete="current-password" /></label>
    </ActionForm>
    {ready === false && <p className="muted" style={{ marginTop: 22 }}>{tr('No account exists yet.')}{' '}<Link href="/setup">{tr('Create the CEO account')}</Link></p>}</>;
}
