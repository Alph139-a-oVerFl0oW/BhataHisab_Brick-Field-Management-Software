import { Paperclip } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { date, number, type Search } from '@/lib/list';
import { PaymentForm } from '@/components/PaymentForm';
import { Delete } from '@/components/Delete';
import { deleteDocument } from '@/app/actions';
import { RouteWindow } from '@/components/Window';
import type { PayList } from '@/app/(app)/payments/page';

export async function PaymentWindow({ searchParams, over }: { searchParams: Search; over?: boolean }) {
  const { tr, partyLabel } = await ui();
  if ((await requireUser('cash')).role === 'employee') redirect('/payments');
  const sp = await searchParams, day = date(sp.date) ?? todayDhaka(), entry = Number(number(sp.entry)) || null, bill = Number(number(sp.bill)) || null;
  const [options, { rows, balances }] = await Promise.all([getFormData(), get<PayList>('payments', { from: day })]);
  const row = entry || bill ? rows.find((r) => r.entry_id === entry && r.bill_id === bill) : null;
  if ((entry || bill) && !row) notFound();
  if (row && !options.categories.some((c) => c.id === row.category)) options.categories.push({ id: row.category, name: row.cname, kind: 'out', party_type: null });
  return <RouteWindow title={row ? tr('Edit payment') : tr('New payment')} over={over} back={`/payments?from=${day}`}>
    <PaymentForm options={options} balances={balances} initial={row ? { ...row, party: partyLabel({ name: row.party, type: row.party_type }) } : { date: day }} docs={row?.docs.map((d) => <p key={d.id} className="row"><a className="chip" href={`/api/document/${d.id}`} target="_blank" rel="noopener"><Paperclip size={16} aria-hidden />{d.name}</a></p>)} />
    {row && row.docs.length > 0 && <div className="row" style={{ marginTop: 14 }}>{row.docs.map((d) => <Delete key={d.id} action={deleteDocument} id={d.id} what={d.name} label={tr('Remove {x}', { x: d.name })} />)}</div>}</RouteWindow>;
}
