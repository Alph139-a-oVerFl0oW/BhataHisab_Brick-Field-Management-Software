import { Plus } from 'lucide-react';
import { Popup } from '@/components/Window';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser } from '@/lib/api';
import Link from 'next/link';
import { todayDhaka } from '@/lib/format';
import { BillForm } from '@/components/BillForm';
import { Delete } from '@/components/Delete';
import { deleteBill } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Coal & purchases') });
export default async function Purchases() {
  const { tr, num, qty, tk, day } = await ui();
  const user = await requireUser('purchases'), edit = user.role !== 'employee';
  const [{ rows, spend }, options] = await Promise.all([
    get<{ rows: { id: number; date: string; category: string; cname: string; party_id: number | null; party: string | null; description: string; qty: number | null; unit: string | null; rate: number | null; amount: number; transport: number | null; market: string | null }[]; spend: { cid: string; name: string; v: number }[] }>('purchases'), getFormData(),
  ]);
  const coal = rows.filter((r) => r.category === 'coal' && r.unit === 'ton'), tons = coal.reduce((a, r) => a + (r.qty ?? 0), 0), value = coal.reduce((a, r) => a + r.amount, 0);
  return (
    <div className="stack">
      <div className="head"><h1>{tr('Coal & purchases')}</h1><div className="row">{edit && <Popup label={tr('Add a purchase')} icon={<Plus size={18} aria-hidden />}><BillForm options={options} date={todayDhaka()} category="coal" purchase /></Popup>}<Link className="btn quiet" href="/materials">{tr('Raw material stock')}</Link></div></div>
      <dl className="figures"><div><dt>{tr('Coal bought')}</dt><dd>{qty(tons)}{' '}{tr('ton')}</dd></div><div><dt>{tr('Average coal rate')}</dt><dd>{tons ? tk(Math.round(value / tons)) : num(0)}</dd></div>{spend.slice(0, 4).map((s) => <div key={s.cid}><dt>{tr('{x} paid', { x: tr(s.name) })}</dt><dd>{tk(s.v)}</dd></div>)}</dl>
        <div className="sheet scroll"><table><thead><tr><th>{tr('Date')}</th><th>{tr('Purchase')}</th><th className="num">{tr('Quantity')}</th><th className="num">{tr('Rate')}</th><th className="num">{tr('Amount')}</th><th className="num">{tr('Vehicle rent')}</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{day(r.date)}</td><td>{r.description}<span className="sub">{r.party_id && <Link href={`/parties/${r.party_id}`}>{r.party}</Link>}{r.market && r.market !== r.party ? `, ${r.market}` : ''}</span>{edit && <Delete action={deleteBill} id={r.id} what={tr('this purchase')} />}</td><td className="num">{r.qty ? `${qty(r.qty)} ${tr(r.unit ?? '')}` : ''}</td><td className="num">{num(r.rate)}</td><td className="num strong">{num(r.amount)}</td><td className="num">{num(r.transport)}</td></tr>)}
            {!rows.length && <tr><td colSpan={6} className="empty">{tr('No purchases yet.')}</td></tr>}</tbody></table></div>
    </div>
  );
}
