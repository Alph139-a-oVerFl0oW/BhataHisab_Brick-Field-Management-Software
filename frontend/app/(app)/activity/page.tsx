import { OFFICE } from '@/lib/constants';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';

export const generateMetadata = async () => ({ title: (await ui()).tr('Activity log') });
export default async function Activity() {
  const { tr, lang } = await ui();
  await requireUser(OFFICE);
  const { rows } = await get<{ rows: { id: number; at: string; name: string | null; action: string; entity: string; summary: string }[] }>('activity');
  const f = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  return <div className="stack"><div><h1>{tr('Activity log')}</h1><p className="muted">{tr('The last 300 changes, and who made them.')}</p></div><div className="sheet scroll"><table><thead><tr><th>{tr('When')}</th><th>{tr('Who')}</th><th>{tr('What')}</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td style={{ whiteSpace: 'nowrap' }}>{f.format(new Date(r.at))}</td><td>{r.name}</td><td>{tr(r.entity)}: {tr(r.action)}<span className="sub">{r.summary}</span></td></tr>)}{!rows.length && <tr><td colSpan={3} className="empty">{tr('No changes yet.')}</td></tr>}</tbody></table></div></div>;
}
