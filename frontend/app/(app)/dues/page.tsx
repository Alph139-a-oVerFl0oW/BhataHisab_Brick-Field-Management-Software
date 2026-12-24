import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { DueList, type Due } from '@/components/DueList';
import { PrintButton } from '@/components/Print';

export const generateMetadata = async () => ({ title: (await ui()).tr('Dues & SMS') });
export default async function Dues() {
  const { tr } = await ui();
  const office = (await requireUser('dues')).role !== 'employee';
  const { ready, rows } = await get<{ ready: boolean; rows: Due[] }>('dues');
  return (
    <div className="stack"><div className="head"><div><h1>{tr('Dues & SMS')}</h1><p>{tr('Every customer who still owes money, from all seasons.')}</p></div><PrintButton /></div>
      {!ready && rows.length > 0 && <p className="notice noprint">{tr('The SMS service is not connected yet. “Text from this phone” opens your phone’s message app with the text ready.')}</p>}
      <DueList rows={rows} ready={ready && office} /></div>
  );
}
