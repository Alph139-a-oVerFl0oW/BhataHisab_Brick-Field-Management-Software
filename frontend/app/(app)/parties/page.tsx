import { Plus } from 'lucide-react';
import { Popup } from '@/components/Window';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import Link from 'next/link';
import { PARTY_TYPES, type PartyType } from '@/lib/constants';
import { ActionForm } from '@/components/ActionForm';
import { saveParty } from '@/app/actions';
import { PartyFields } from '@/components/PartyFields';
import { Balance } from '@/components/Balance';

export const generateMetadata = async () => ({ title: (await ui()).tr('People & ledgers') });
export default async function Parties({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { tr, num } = await ui();
  const user = await requireUser('people');
  const { type } = await searchParams;
  const t = type && type in PARTY_TYPES ? (type as PartyType) : null;
  const { rows } = await get<{ rows: { id: number; name: string; type: PartyType; place: string | null; phone: string | null; active: boolean; paid: number; got: number; billed: number; sold: number; prev: number }[] }>('parties', { type: t ?? undefined });
  return (
    <div className="stack">
      <div className="head"><h1>{tr('People & ledgers')}</h1>{user.role !== 'employee' && <Popup label={tr('Add a person')} icon={<Plus size={18} aria-hidden />}><ActionForm action={saveParty} submit={tr('Save person')}><PartyFields initial={{ type: t ?? 'majee' }} /></ActionForm></Popup>}</div>
      <nav className="tabs" aria-label={tr('Type')}><Link href="/parties" aria-current={!t || undefined}>{tr('Everyone')}</Link>{Object.entries(PARTY_TYPES).map(([k, v]) => <Link key={k} href={`/parties?type=${k}`} aria-current={t === k || undefined}>{tr(v)}</Link>)}</nav>
        <div className="sheet scroll"><table><thead><tr><th>{tr('Name')}</th><th className="num">{tr('From last season')}</th><th className="num">{tr('Work or bills')}</th><th className="num">{tr('Paid to them')}</th><th className="num">{tr('Received from them')}</th><th className="num">{tr('Balance')}</th></tr></thead>
          <tbody>{rows.map((p) => <tr key={p.id}><td><Link href={`/parties/${p.id}`}>{p.name}</Link><span className="sub">{[tr(PARTY_TYPES[p.type]), p.place, p.active ? null : tr('Not active')].filter(Boolean).join(', ')}</span></td><td className="num">{p.prev ? <Balance type={p.type} v={p.prev} /> : ''}</td><td className="num">{num((p.type === 'customer' ? p.sold : p.billed) || null)}</td><td className="num">{num(p.paid || null)}</td><td className="num">{num(p.got || null)}</td><td className="num"><Balance type={p.type} v={p.prev + p.billed + p.got - p.paid - p.sold} /></td></tr>)}
            {!rows.length && <tr><td colSpan={6} className="empty">{tr('No one here yet. People are added when you name them in the cash book.')}</td></tr>}</tbody></table></div>
    </div>
  );
}
