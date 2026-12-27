import { Plus } from 'lucide-react';
import { Popup } from '@/components/Window';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { date, word, type Search } from '@/lib/list';
import { Cards } from '@/components/Cards';
import { Finder, ListHead } from '@/components/Lists';
import { DepositForm } from '@/components/ReceiptForms';

export const generateMetadata = async () => ({ title: (await ui()).tr('Advance deposits') });
type Row = { id: number; date: string; amount: number; v: number; note: string | null; particulars: string; party_id: number | null; name: string | null; phone: string | null; place: string | null };
export default async function Deposits({ searchParams }: { searchParams: Search }) {
  const { tr, digits, num, tk, day } = await ui();
  const office = (await requireUser('dues')).role !== 'employee';
  const sp = await searchParams, all = sp.show === 'all', q = word(sp.q), from = date(sp.from), to = date(sp.to), today = todayDhaka();
  const a = from ?? (all || q ? undefined : today), b = to ?? (from || all || q ? undefined : today);
  const [{ rows, smsReady }, options] = await Promise.all([get<{ rows: Row[]; smsReady: boolean }>('receipts', { kind: 'advance', q, from: a, to: b }), getFormData()]);
  return (
    <div className="stack"><ListHead title={tr('Advance deposits')} sub={tr('Money a customer pays before a challan is written.')} tabs={[['/deposits', tr('Today'), !all && !q && !from && !to], ['/deposits?show=all', tr('All deposits'), all && !q && !from && !to]]}>{office && <Popup label={tr('New deposit')} icon={<Plus size={18} aria-hidden />}><DepositForm options={options} date={today} sms={smsReady} /></Popup>}</ListHead>
      <Finder q={q} search={tr('Name, phone or receipt no')} from={a ?? null} to={b ?? null} keep={{ show: all ? 'all' : undefined }} reset={q || from || to ? '/deposits' : undefined} />
      <dl className="figures"><div><dt>{tr('Total deposits')}</dt><dd>{tk(rows.reduce((s, r) => s + r.amount, 0))}</dd></div><div><dt>{tr('Receipts')}</dt><dd>{num(rows.length)}</dd></div><div><dt>{tr('Not used yet, all customers')}</dt><dd>{tk(Object.values(options.advances).reduce((s, v) => s + v, 0))}</dd></div></dl>
        <div className="sheet"><Cards><thead><tr><th>{tr('Receipt no')}</th><th>{tr('Date')}</th><th>{tr('Customer')}</th><th>{tr('Note')}</th><th className="num">{tr('Amount')}</th><th className="num">{tr('Not used yet')}</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td><Link href={`/receipts/${r.id}`}>{digits(r.id)}</Link></td><td>{day(r.date)}</td><td>{r.name ?? r.particulars}<span className="sub">{[r.phone, r.place].filter(Boolean).join(', ')}</span></td><td>{r.note}</td><td className="num strong">{num(r.amount)}</td><td className="num">{num(r.v)}</td></tr>)}
            {!rows.length && <tr><td colSpan={6} className="empty">{q ? tr('Nothing matches this search.') : tr('No advance deposit on these dates.')}</td></tr>}</tbody></Cards></div>
    </div>
  );
}
