import { Plus } from 'lucide-react';
import { Popup } from '@/components/Window';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser, type Entry } from '@/lib/api';
import Link from 'next/link';
import { todayDhaka } from '@/lib/format';
import { EntryForm } from '@/components/EntryForm';

export const generateMetadata = async () => ({ title: (await ui()).tr('Loans') });
export default async function Loans() {
  const { tr, num, tk, day } = await ui();
  const user = await requireUser('loans'), edit = user.role !== 'employee';
  const [{ rows }, options] = await Promise.all([get<{ rows: Entry[] }>('loans'), getFormData()]);
  const by = new Map<string, { id: number | null; name: string; took: number; repaid: number; gave: number; back: number }>();
  for (const e of rows) {
    const k = String(e.party_id), r = by.get(k) ?? { id: e.party_id, name: e.party_name ?? tr('Name not written'), took: 0, repaid: 0, gave: 0, back: 0 };
    if (e.category === 'loan_in') r.took += e.amount; else if (e.category === 'loan_out') r.repaid += e.amount; else if (e.category === 'loan_given') r.gave += e.amount; else r.back += e.amount;
    by.set(k, r);
  }
  const list = [...by.values()].map((r) => ({ ...r, net: r.took - r.repaid - r.gave + r.back })).sort((a, b) => b.net - a.net);
  const today = todayDhaka();
  return (
    <div className="stack"><div className="head"><h1>{tr('Loans')}</h1>{edit && <div className="row"><Popup label={tr('Loan money received')} icon={<Plus size={18} aria-hidden />}><EntryForm kind="in" only={['loan_in', 'loan_back']} options={options} initial={{ date: today }} submit={tr('Save')} /></Popup><Popup label={tr('Loan money paid out')} look="btn quiet" icon={<Plus size={18} aria-hidden />}><EntryForm kind="out" only={['loan_out', 'loan_given']} options={options} initial={{ date: today }} submit={tr('Save')} /></Popup></div>}</div>
      <section className="sheet scroll"><h2>{tr('By person')}</h2><table><thead><tr><th>{tr('Name')}</th><th className="num">{tr('You took')}</th><th className="num">{tr('You repaid')}</th><th className="num">{tr('You gave')}</th><th className="num">{tr('Came back')}</th><th className="num">{tr('Balance')}</th></tr></thead><tbody>{list.map((r) => <tr key={r.name + r.id}><td>{r.id ? <Link href={`/parties/${r.id}`}>{r.name}</Link> : r.name}</td><td className="num">{num(r.took)}</td><td className="num">{num(r.repaid)}</td><td className="num">{num(r.gave)}</td><td className="num">{num(r.back)}</td><td className="num">{r.net === 0 ? <span className="muted">{tr('Settled')}</span> : <><span className="strong">{tk(Math.abs(r.net))}</span><span className="sub">{r.net > 0 ? tr('you owe') : r.id ? tr('owes you') : tr('repaid, lender not named')}</span></>}</td></tr>)}{!list.length && <tr><td colSpan={6} className="empty">{tr('No loans.')}</td></tr>}</tbody></table></section>
      <section className="sheet scroll"><h2>{tr('All loan entries')}</h2><table><thead><tr><th>{tr('Date')}</th><th>{tr('Particulars')}</th><th className="num">{tr('Received')}</th><th className="num">{tr('Paid')}</th></tr></thead><tbody>{rows.map((e) => <tr key={e.id}><td>{day(e.date)}</td><td>{edit ? <Link className="plain" href={`/entries/${e.id}`}>{e.particulars}</Link> : e.particulars}<span className="sub">{tr(e.category_name)}</span></td><td className="num">{e.kind === 'in' ? num(e.amount) : ''}</td><td className="num">{e.kind === 'out' ? num(e.amount) : ''}</td></tr>)}</tbody></table></section>
    </div>
  );
}
