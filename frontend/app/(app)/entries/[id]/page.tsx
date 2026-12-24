import { OFFICE } from '@/lib/constants';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser, type Entry } from '@/lib/api';
import { notFound } from 'next/navigation';
import { EntryForm } from '@/components/EntryForm';
import { Delete } from '@/components/Delete';
import { deleteEntry } from '@/app/actions';
import Link from 'next/link';

export const generateMetadata = async () => ({ title: (await ui()).tr('Entry') });
export default async function EntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { tr, day, partyLabel } = await ui();
  await requireUser(OFFICE);
  const id = (await params).id;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const [{ entry: e, lock }, options] = await Promise.all([get<{ entry: Entry; lock: string | null }>(`entries/${id}`), getFormData()]);
  // Keep a hidden category available while editing an old entry
  if (!options.categories.some((c) => c.id === e.category)) options.categories.push({ id: e.category, name: e.category_name, kind: e.kind, party_type: null });
  const locked = e.account === 'cash' && lock != null && e.date <= lock;
  return (
    <div className="stack" style={{ maxWidth: 640 }}>
      <div><h1>{e.kind === 'in' ? tr('Money received') : tr('Money spent')}</h1><p className="muted">{e.account === 'cash' ? <Link href={`/cashbook?date=${e.date}`}>{day(e.date, true)}</Link> : tr('Paid outside the cash book')}{e.source ? `, ${tr('from the old khata')} ${e.source.replace('excel:', '')}` : ''}</p></div>
      {locked && <p className="notice">{tr('The cash book is closed up to {d}. The CEO can reopen it to change this entry.', { d: day(lock) })}</p>}
      <div className="sheet"><EntryForm kind={e.kind} options={options} submit={tr('Save changes')} initial={{ ...e, party: e.party_name ? partyLabel({ name: e.party_name, type: e.party_type! }) : '' }} />
        {!locked && <div style={{ marginTop: 18 }}><Delete action={deleteEntry} id={e.id} what={tr('this entry')} label={tr('Delete this entry')} /></div>}</div>
    </div>
  );
}
