import { PROFIT } from '@/lib/constants';
import { ui } from '@/lib/ui';
import Link from 'next/link';
import { get, getFormData, requireUser, type Entry } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { EntryForm } from '@/components/EntryForm';

export const generateMetadata = async () => ({ title: (await ui()).tr('Season advances') });
export default async function Advances() {
  const { tr, num, tk, day } = await ui();
  const user = await requireUser(PROFIT), edit = user.role !== 'employee';
  const [{ rows }, options] = await Promise.all([get<{ rows: Entry[] }>('advances'), getFormData()]);
  return (
    <div className="stack">
      <div className="head"><div><h1>{tr('Season advances')}</h1><p>{tr('Money the owner paid directly, outside the daily cash book. It counts in ledgers and total cost, not in cash in hand.')}</p></div></div>
      <div className={edit ? 'side-form' : ''}>
        <div className="sheet scroll"><table><thead><tr><th>{tr('Date')}</th><th>{tr('Person')}</th><th>{tr('Particulars')}</th><th className="num">{tr('Amount')}</th></tr></thead>
          <tbody>{rows.map((e) => <tr key={e.id}><td>{day(e.date)}</td><td>{e.party_id && <Link href={`/parties/${e.party_id}`}>{e.party_name}</Link>}<span className="sub">{tr(e.category_name)}</span></td><td>{edit ? <Link className="plain" href={`/entries/${e.id}`}>{e.particulars}</Link> : e.particulars}</td><td className="num">{num(e.amount)}</td></tr>)}
            {!rows.length && <tr><td colSpan={4} className="empty">{tr('No season advances yet.')}</td></tr>}</tbody>
          <tfoot><tr><td colSpan={3}>{tr('Total')}</td><td className="num">{tk(rows.reduce((a, e) => a + e.amount, 0))}</td></tr></tfoot></table></div>
        {edit && <section className="sheet"><h2>{tr('Add an advance')}</h2><EntryForm kind="out" options={options} submit={tr('Save advance')} only={['majee', 'load', 'unload', 'fire', 'mud', 'coal', 'firewood', 'land', 'veku', 'tractor', 'salary', 'other_out']} initial={{ date: todayDhaka(), account: 'direct', pay_type: 'advance' }} /></section>}
      </div>
    </div>
  );
}
