import { Phone, Plus } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { latinDigits } from '@/lib/format';
import { callLink } from '@/lib/phone';
import { PARTY_TYPES, type PartyType } from '@/lib/constants';
import { link, number, word, type Search } from '@/lib/list';
import { Popup } from '@/components/Window';
import { Cards } from '@/components/Cards';
import { Finder, ListHead, Pager } from '@/components/Lists';
import { Delete } from '@/components/Delete';
import { PhoneForm, type PhoneRow } from '@/components/PhoneForm';
import { deletePhone } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Phone numbers') });
const SIZE = 25;
export default async function Phones({ searchParams }: { searchParams: Search }) {
  const { tr, num, digits } = await ui();
  const edit = (await requireUser('people')).role !== 'employee';
  const sp = await searchParams, q = word(sp.q), khata = sp.show === 'khata', show = khata ? 'khata' : undefined;
  const { saved, people } = await get<{ saved: PhoneRow[]; people: { id: number; name: string; place: string | null; type: PartyType; phone: string }[] }>('phones');
  const all: (PhoneRow & { party?: boolean })[] = khata ? people.map((p) => ({ id: p.id, name: p.name, place: p.place, job: tr(PARTY_TYPES[p.type]), phone: p.phone, party: true })) : saved;
  const plain = (s: string) => latinDigits(s).replace(/[\s-]/g, '').toLowerCase();
  const rows = q ? all.filter((r) => [r.name, r.place, r.job, r.phone].some((x) => x && plain(x).includes(plain(q)))) : all;
  const pages = Math.max(1, Math.ceil(rows.length / SIZE)), page = Math.min(pages, Math.max(1, Number(number(sp.page) ?? 1))), first = (page - 1) * SIZE;
  return (
    <div className="stack"><ListHead title={tr('Phone numbers')} sub={tr('Mechanics, drivers, offices and everyone else you need to call.')} tabs={[['/phones', `${tr('Saved numbers')} (${num(saved.length)})`, !khata], ['/phones?show=khata', `${tr('People in the khata')} (${num(people.length)})`, khata]]}>{edit && <Popup label={tr('New number')} icon={<Plus size={18} aria-hidden />}><PhoneForm /></Popup>}</ListHead>
      <Finder q={q} search={tr('Name, number, occupation or address')} keep={{ show }} reset={q ? link('/phones', { show }) : undefined} />
      <section className="sheet"><Cards><thead><tr><th>#</th><th>{tr('Name')}</th><th>{tr('Address')}</th><th>{tr('Occupation')}</th><th>{tr('Phone number')}</th>{edit && !khata && <th className="noprint" />}</tr></thead>
        <tbody>{rows.slice(first, first + SIZE).map((r, i) => <tr key={r.id}><td className="muted">{num(first + i + 1)}</td><td className="strong">{r.party ? <Link href={`/parties/${r.id}`}>{r.name}</Link> : r.name}</td><td>{r.place}</td><td>{r.job}</td><td><a className="chip" href={callLink(r.phone)}><Phone size={15} aria-hidden />{digits(r.phone)}</a></td>{edit && !khata && <td className="noprint"><span className="acts"><Popup label={tr('Edit')} title={tr('Edit number')} look="link plain"><PhoneForm row={r} /></Popup><Delete action={deletePhone} id={r.id} what={r.name} /></span></td>}</tr>)}
          {!rows.length && <tr><td colSpan={6} className="empty">{q ? tr('Nothing found.') : khata ? tr('Nobody in the khata has a phone number yet.') : tr('No numbers yet. Add the first with “New number”.')}</td></tr>}</tbody></Cards>
        {rows.length > 0 && <Pager page={page} pages={pages} n={rows.length} href={(p) => link('/phones', { q, show, page: p })} />}</section>
    </div>
  );
}
