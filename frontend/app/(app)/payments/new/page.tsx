import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { date, number, type Search } from '@/lib/list';
import { PaymentForm } from '@/components/PaymentForm';
import { Delete } from '@/components/Delete';
import { deleteDocument } from '@/app/actions';
import type { PayList } from '../page';

export const generateMetadata = async () => ({ title: (await ui()).tr('Payment') });
export default async function Payment({ searchParams }: { searchParams: Search }) {
  const { tr, partyLabel } = await ui();
  if ((await requireUser('cash')).role === 'employee') redirect('/payments');
  const sp = await searchParams, day = date(sp.date) ?? todayDhaka(), entry = Number(number(sp.entry)) || null, bill = Number(number(sp.bill)) || null;
  const [options, { rows, balances }] = await Promise.all([getFormData(), get<PayList>('payments', { from: day })]);
  const row = entry || bill ? rows.find((r) => r.entry_id === entry && r.bill_id === bill) : null;
  if ((entry || bill) && !row) notFound();
  if (row && !options.categories.some((c) => c.id === row.category)) options.categories.push({ id: row.category, name: row.cname, kind: 'out', party_type: null });
  return <div className="stack form-page"><div className="head"><h1>{row ? tr('Edit payment') : tr('New payment')}</h1><Link className="btn quiet" href={`/payments?from=${day}`}>{tr('Payment khata')}</Link></div>
    <div className="sheet"><PaymentForm options={options} balances={balances} initial={row ? { ...row, party: partyLabel({ name: row.party, type: row.party_type }) } : { date: day }} />
      {row?.docs.map((d) => <p key={d.id} style={{ marginTop: 14 }}><a href={`/api/document/${d.id}`} target="_blank" rel="noopener">{d.name}</a> <Delete action={deleteDocument} id={d.id} what={d.name} label={tr('Remove this document')} /></p>)}</div></div>;
}
