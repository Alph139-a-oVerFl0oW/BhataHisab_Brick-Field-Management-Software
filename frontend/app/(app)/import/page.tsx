import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { ImportPanel } from '@/components/ImportPanel';
import { ActionForm } from '@/components/ActionForm';
import { undoImport } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Old khata') });
export const maxDuration = 60;
export default async function ImportPage() {
  const { tr, num } = await ui();
  await requireUser(['ceo']);
  const { count } = await get<{ count: number }>('import');
  return (
    <div className="stack" style={{ maxWidth: 980 }}><div><h1>{tr('Old khata')}</h1><p className="muted">{count ? tr('The old khata is in the app. Everything from now on is written here.') : tr('Bring in the old Excel khata once, at the start. You see what was found before anything is saved. After that, everything is written here.')}</p></div>
      {count ? <><div className="sheet"><h2>{tr('{n} entries came from the old khata', { n: num(count) })}</h2><p style={{ marginBottom: 14 }}>{tr('You can open and correct any of them in the cash book.')}</p><Link className="btn" href="/cashbook">{tr('Open today’s cash book')}</Link></div><details className="sheet"><summary>{tr('Bring it in again')}</summary><p>{tr('To import again, remove them first. Entries you typed yourself stay, but corrections made to imported entries are lost.')}</p><ActionForm action={undoImport} submit={tr('Remove imported records')} quiet confirm={tr('Remove every record that came from the old khata, with any corrections made to them? This can’t be undone.')} /></details></> : <ImportPanel />}
    </div>
  );
}
