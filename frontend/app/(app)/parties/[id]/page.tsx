import { ui } from '@/lib/ui';
import { get, getFormData, getSettings, requireUser } from '@/lib/api';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OFFICE, BILL_CATEGORY, PARTY_TYPES, PAY_TYPES, type PartyType } from '@/lib/constants';
import { todayDhaka } from '@/lib/format';
import { ActionForm } from '@/components/ActionForm';
import { BillForm } from '@/components/BillForm';
import { PartyFields } from '@/components/PartyFields';
import { Balance } from '@/components/Balance';
import { PrintButton } from '@/components/Print';
import { Delete } from '@/components/Delete';
import { deleteBill, deleteParty, mergeParty, saveParty } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Ledger') });
type P = { id: number; name: string; type: PartyType; phone: string | null; place: string | null; terms: string | null; active: boolean };
type L = { src: string; id: number; date: string; text: string; sub: string | null; plus: number; minus: number; qty: number | null; unit: string | null; rate: number | null; direct: boolean };
export default async function Ledger({ params }: { params: Promise<{ id: string }> }) {
  const { tr, num, qty, tk, day, partyLabel } = await ui();
  const user = await requireUser(OFFICE);
  const id = (await params).id;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const [{ party: p, lines: all, from, byType }, options, co] = await Promise.all([get<{ party: P; lines: L[]; from: string; byType: { t: string; v: number }[] }>(`parties/${id}`), getFormData(), getSettings()]);
  const customer = p.type === 'customer', owner = p.type === 'owner';
  const billCat = customer ? null : BILL_CATEGORY[p.type] ?? 'other_out';
  const lines = all.filter((l) => l.date >= from), prev = all.filter((l) => l.date < from).reduce((a, l) => a + l.plus - l.minus, 0);
  let bal = prev;
  const total = all.reduce((a, l) => a + l.plus - l.minus, 0), edit = user.role !== 'employee';
  return (
    <div className="stack">
      <div className="head"><div><p className="printonly strong">{co.company}</p><h1>{p.name}</h1><p>{[tr(PARTY_TYPES[p.type]), p.place, p.phone].filter(Boolean).join(', ')}</p></div><div className="row noprint"><Link className="btn quiet" href={`/parties?type=${p.type}`}>{tr('All: {x}', { x: tr(PARTY_TYPES[p.type]) })}</Link><PrintButton label={tr('Print statement')} /></div></div>
      <dl className="figures"><div><dt>{tr('Balance')}</dt><dd><Balance type={p.type} v={total} /></dd></div>{!customer && byType.length > 1 && byType.map((b) => <div key={b.t}><dt>{b.t === 'normal' ? tr('Other payments') : tr(PAY_TYPES[b.t as keyof typeof PAY_TYPES])}</dt><dd>{tk(b.v)}</dd></div>)}</dl>
      {p.terms && <p className="sheet">{p.terms}</p>}
      {!customer && !owner && total < 0 && !lines.some((l) => l.src === 'bill') && ['majee', 'load', 'unload', 'fire', 'mud'].includes(p.type) && <p className="notice noprint">{tr('Only payments are recorded so far, so all of it counts as paid ahead. Add the work done to see the true balance.')}</p>}
      <div className={edit && !customer && !owner ? 'side-form' : ''}>
        <div className="sheet scroll"><table><thead><tr><th>{tr('Date')}</th><th>{tr('Details')}</th><th className="num">{customer ? tr('Received') : owner ? tr('Put in') : tr('Work or bill')}</th><th className="num">{customer ? tr('Sale') : tr('Paid')}</th><th className="num">{tr('Balance')}</th></tr></thead>
          <tbody>{prev !== 0 && <tr><td>{day(from)}</td><td colSpan={3}>{tr('Balance from last season')}</td><td className="num">{num(prev)}</td></tr>}{lines.map((l) => { bal += l.plus - l.minus; const href = l.src === 'entry' && edit ? `/entries/${l.id}` : l.src === 'sale' ? `/sales/${l.id}` : null; return (
            <tr key={l.src + l.id}><td>{day(l.date)}</td><td>{href ? <Link className="plain" href={href}>{l.text}</Link> : l.text}<span className="sub">{[l.src === 'bill' ? tr('Work or bill') : l.src === 'sale' ? null : tr(PAY_TYPES[l.sub as keyof typeof PAY_TYPES] ?? l.sub ?? ''), l.qty ? `${qty(l.qty)} ${tr(l.unit ?? '')}${l.rate ? ` × ${num(l.rate)}` : ''}` : null, l.direct ? tr('outside the cash book') : null].filter(Boolean).join(', ')}{l.src === 'bill' && edit && <Delete action={deleteBill} id={l.id} what={tr('this bill')} />}</span></td><td className="num">{l.plus ? num(l.plus) : ''}</td><td className="num">{l.minus ? num(l.minus) : ''}</td><td className="num">{num(bal)}</td></tr>); })}
            {!lines.length && <tr><td colSpan={5} className="empty">{tr('No payments or bills yet.')}</td></tr>}</tbody></table></div>
        {edit && !customer && !owner && <section className="sheet noprint"><h2>{tr('Add work or a bill')}</h2><p className="muted small">{tr('What {name} has earned. It is set against what you paid.', { name: p.name })}</p><BillForm options={options} date={todayDhaka()} category={billCat!} party={partyLabel(p)} /></section>}
      </div>
      {edit && <details className="sheet noprint"><summary>{tr('Edit {name}', { name: p.name })}</summary><ActionForm action={saveParty} submit={tr('Save changes')} keep><PartyFields initial={p} /></ActionForm>
        {user.role === 'ceo' && <div style={{ marginTop: 22 }}><h3>{tr('Same person written twice?')}</h3><p className="muted small">{tr('Moves every record of {name} to the person you choose, then removes {name}.', { name: p.name })}</p><ActionForm action={mergeParty} submit={tr('Merge')} quiet confirm={tr('Move all records of {name} and remove this name?', { name: p.name })}><input type="hidden" name="id" value={p.id} /><label>{tr('Merge into')}<select name="into" defaultValue="" required><option value="" disabled>{tr('Choose')}</option>{options.parties.filter((x) => x.id !== p.id).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label></ActionForm></div>}
        {!lines.length && <div style={{ marginTop: 16 }}><Delete action={deleteParty} id={p.id} what={p.name} label={tr('Delete this person')} /></div>}</details>}
    </div>
  );
}
