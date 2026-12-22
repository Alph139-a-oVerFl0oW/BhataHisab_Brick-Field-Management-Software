import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { ImportPanel } from '@/components/ImportPanel';
import { ActionForm } from '@/components/ActionForm';
import { undoImport } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Import Excel') });
export const maxDuration = 60;
export default async function ImportPage() {
  const { tr, num } = await ui();
  await requireUser(['ceo']);
  const { count } = await get<{ count: number }>('import');
  return (
    <div className="stack" style={{ maxWidth: 980 }}><div><h1>{tr('Import Excel')}</h1><p className="muted">{tr('Reads the daily khata workbook. You see what was found before anything is saved.')}</p></div>
      {count ? <div className="sheet"><h2>{tr('{n} entries came from Excel', { n: num(count) })}</h2><p>{tr('To import again, remove them first. Entries you typed yourself stay, but corrections made to imported entries are lost.')}</p><ActionForm action={undoImport} submit={tr('Remove imported records')} quiet confirm={tr('Remove every record that came from Excel, with any corrections made to them? This can’t be undone.')} /></div> : <ImportPanel />}
    </div>
  );
}
