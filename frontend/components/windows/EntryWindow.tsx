import { ui } from '@/lib/ui';
import { get, getFormData, requireUser, type Entry } from '@/lib/api';
import { notFound } from 'next/navigation';
import { EntryForm } from '@/components/EntryForm';
import { Delete } from '@/components/Delete';
import { deleteEntry } from '@/app/actions';
import { RouteWindow } from '@/components/Window';

export async function EntryWindow({ params, over }: { params: Promise<{ id: string }>; over?: boolean }) {
  const { tr, day, partyLabel } = await ui();
  await requireUser(['ceo', 'manager', 'accountant']);
  const id = (await params).id;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const [{ entry: e, lock }, options] = await Promise.all([get<{ entry: Entry; lock: string | null }>(`entries/${id}`), getFormData()]);
  // Keep a hidden category available while editing an old entry
  if (!options.categories.some((c) => c.id === e.category)) options.categories.push({ id: e.category, name: e.category_name, kind: e.kind, party_type: null });
  const locked = e.account === 'cash' && lock != null && e.date <= lock;
  return (
    <RouteWindow title={e.kind === 'in' ? tr('Money received') : tr('Money spent')} sub={[e.account === 'cash' ? day(e.date, true) : tr('Paid outside the cash book'), e.source && `${tr('from the old khata')} ${e.source.replace('excel:', '')}`].filter(Boolean).join(', ')} over={over} back={e.account === 'cash' ? `/cashbook?date=${e.date}` : e.account === 'old' ? `/payables/${e.party_id}` : '/advances'}>
      {locked && <p className="notice" style={{ marginBottom: 14 }}>{tr('The cash book is closed up to {d}. The CEO can reopen it to change this entry.', { d: day(lock) })}</p>}
      {!locked && <div style={{ marginBottom: 12 }}><Delete action={deleteEntry} id={e.id} what={tr('this entry')} label={tr('Delete this entry')} /></div>}
      <EntryForm kind={e.kind} options={options} submit={tr('Save changes')} initial={{ ...e, party: e.party_name ? partyLabel({ name: e.party_name, type: e.party_type! }) : '' }} />
    </RouteWindow>
  );
}
