import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ui } from '@/lib/ui';
import { get, getSettings, requireUser } from '@/lib/api';
import type { Search } from '@/lib/list';
import { AutoPrint, PrintButton } from '@/components/Print';

export const generateMetadata = async () => ({ title: (await ui()).tr('Money receipt') });
type Receipt = { id: number; date: string; amount: number; v: number; note: string | null; particulars: string; name: string | null; phone: string | null; place: string | null; pay_on: string | null; due_before: number | null; receipt: string; taken_by: string | null; challans: { id: number; no: string; amount: number }[] };
export default async function ReceiptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { tr, challan, digits, num, tk, day } = await ui();
  const user = await requireUser('dues'), id = (await params).id;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const [{ receipt: r, due, mobile, message }, co, sp] = await Promise.all([get<{ receipt: Receipt; due: number; mobile: string | null; message: string }>(`receipts/${id}`), getSettings(), searchParams]);
  const advance = r.receipt === 'advance', back = advance ? '/deposits' : '/dues?show=got', left = r.due_before == null ? due : Math.max(0, r.due_before - r.amount);
  return (
    <div className="stack slip">{sp.print === '1' && <AutoPrint />}
      <div className="head noprint"><h1>{tr('Money receipt')} {digits(r.id)}</h1><div className="row"><Link className="btn quiet" href={back}>{advance ? tr('Advance deposits') : tr('Collections')}</Link>{user.role !== 'employee' && mobile && <a className="btn quiet" href={`sms:+${mobile}?body=${encodeURIComponent(message)}`}>{tr('Text from this phone')}</a>}{user.role !== 'employee' && <Link className="btn quiet" href={`/entries/${r.id}`}>{tr('Edit')}</Link>}<PrintButton label={tr('Print receipt')} /></div></div>
      <div className="sheet stack">
        <div className="head"><div><h2 style={{ fontSize: 23 }}>{co.company}</h2><p>{[co.address, co.phone].filter(Boolean).join(', ')}</p></div><div className="num"><p className="strong" style={{ color: 'inherit' }}>{tr('Receipt no')} {digits(r.id)}</p><p>{day(r.date)}</p></div></div>
        <dl><dt>{tr('Received from')}</dt><dd>{[r.name ?? r.particulars, r.phone].filter(Boolean).join(', ')}</dd>{r.place && <><dt>{tr('Address')}</dt><dd>{r.place}</dd></>}<dt>{tr('For')}</dt><dd>{advance ? tr('Advance for bricks') : tr('Brick dues')}{r.challans.length > 0 && <>{': '}{r.challans.map((c) => `${challan(c.no)} (${tk(c.amount)})`).join(', ')}</>}</dd>{r.note && <><dt>{tr('Note')}</dt><dd>{r.note}</dd></>}{r.taken_by && <><dt>{tr('Taken by')}</dt><dd>{r.taken_by}</dd></>}</dl>
        <div className="result"><span>{tr('Received')} <b>{tk(r.amount)}</b></span>{!advance && <span>{tr('Still due')} <b>{tk(left)}</b></span>}</div>
        {!advance && left > 0 && r.pay_on && <p>{tr('Will pay the rest on')} {day(r.pay_on)}</p>}
        <div className="signs"><span>{tr('Customer’s signature')}</span><span>{tr('Received by')}</span></div>
      </div></div>
  );
}
