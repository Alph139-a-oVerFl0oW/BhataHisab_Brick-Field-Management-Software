import { ArrowDownLeft, ArrowUpRight, Lock, Search } from 'lucide-react';
import { Popup } from '@/components/Window';
import { ui } from '@/lib/ui';
import { get, getFormData, getSettings, requireUser, type Entry } from '@/lib/api';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { addDays, isDate, todayDhaka } from '@/lib/format';
import { EntryForm } from '@/components/EntryForm';
import { ActionForm } from '@/components/ActionForm';
import { PrintButton } from '@/components/Print';
import { closeDay, reopenDay } from '@/app/actions';
import { PAY_TYPES } from '@/lib/constants';

export const generateMetadata = async () => ({ title: (await ui()).tr('Cash book') });
export default async function CashBook({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { tr, num, tk, day, time } = await ui();
  const user = await requireUser('cash');
  const { date: want } = await searchParams;
  if (want && !isDate(want)) redirect('/cashbook');
  const date = want ?? todayDhaka();
  const [{ entries, opening, lock, close, summary }, options, settings] = await Promise.all([
    get<{ entries: Entry[]; summary: { t: string; v: number }[]; opening: number; lock: string | null; close: { counted: number; computed: number; note: string | null; by: string } | null }>('cashbook', { date }), getFormData(), getSettings(),
  ]);
  const ins = entries.filter((e) => e.kind === 'in'), outs = entries.filter((e) => e.kind === 'out');
  const sum = (l: Entry[]) => l.reduce((s, e) => s + e.amount, 0);
  const received = sum(ins), spent = sum(outs), closing = Math.round((opening + received - spent) * 100) / 100;
  const locked = lock != null && date <= lock, canEdit = !locked && user.role !== 'employee';
  const part = (t: string) => summary.find((x) => x.t === t)?.v ?? 0;
  const list = (rows: Entry[], start: number) => rows.map((e, i) => (
    <tr key={e.id}><td>{num(start + i)}</td>
      <td>{user.role === 'employee' ? e.particulars : <Link className="plain" href={`/entries/${e.id}`}>{e.particulars}</Link>}<span className="sub">{tr(e.category_name)}{e.pay_type && e.pay_type !== 'salary' ? `, ${tr(PAY_TYPES[e.pay_type as keyof typeof PAY_TYPES] ?? '').toLowerCase()}` : ''}{e.qty ? `, ${num(e.qty)} ${tr(e.unit ?? '')}` : ''}{e.at?.slice(0, 10) === date && `, ${time(e.at)}`}</span></td>
      <td className="num">{num(e.amount)}</td></tr>));
  return (
    <div className="stack">
      <div className="head"><div><p className="printonly strong">{settings.company}</p><h1>{day(date, true)}</h1></div>
        <div className="row noprint">
          <Link className="btn quiet" href={`/cashbook?date=${addDays(date, -1)}`}>{tr('Previous day')}</Link><Link className="btn quiet" href={`/cashbook?date=${addDays(date, 1)}`}>{tr('Next day')}</Link>
          <form className="row"><input type="date" name="date" aria-label={tr('Go to date')} defaultValue={date} key={date} style={{ width: 160, margin: 0 }} /><button className="btn quiet">{tr('Go')}</button></form>
          <Link className="btn quiet" href={`/cashbook/month?m=${date.slice(0, 7)}`}>{tr('Whole month')}</Link><PrintButton /></div></div>
      <form className="filter noprint" action="/cashbook/search"><label className="grow">{tr('Search the cash book')}<span className="searchbox"><Search size={18} aria-hidden /><input type="search" name="q" required maxLength={80} placeholder={tr('Name, details or challan no')} /></span></label><button className="btn quiet">{tr('Search')}</button></form>
      {canEdit && <div className="row noprint"><Popup label={tr('Add money received')} sub={day(date, true)} icon={<ArrowDownLeft size={19} aria-hidden />}><EntryForm key={`i${date}`} kind="in" options={options} initial={{ date }} /></Popup><Popup label={tr('Add money spent')} sub={day(date, true)} look="btn soft" icon={<ArrowUpRight size={19} aria-hidden />}><EntryForm key={`o${date}`} kind="out" options={options} initial={{ date }} /></Popup>{entries.length > 0 && <Popup label={tr('Close the day')} sub={tr('Count the cash box and write the amount. Closing also locks every earlier day.')} look="btn quiet" icon={<Lock size={17} aria-hidden />}><ActionForm key={date} action={closeDay} submit={tr('Close day')} confirm={tr('Close {d}? Only the CEO can reopen it.', { d: day(date) })}><input type="hidden" name="date" value={date} /><div className="fields"><label>{tr('Counted cash')}<input name="counted" required inputMode="decimal" /></label><label>{tr('Note')}{' '}<span className="hint">{tr('if it is different')}</span><input name="note" /></label></div></ActionForm></Popup>}</div>}
      {locked && !close && <p className="notice noprint">{tr('This day is closed because a later day was closed. The cash book is closed up to {d}.', { d: day(lock) })}</p>}
      <div className="stack">
        <div className="khata">
          <section className="in"><h2><i><ArrowDownLeft size={18} aria-hidden /></i>{tr('Received')}</h2><div className="scroll grow"><table><thead><tr><th>{tr('No')}</th><th>{tr('Particulars')}</th><th className="num">{tr('Amount')}</th></tr></thead>
            <tbody><tr><td>{num(1)}</td><td>{tr('Former currency')}<span className="sub">{tr('Brought forward from the day before')}</span></td><td className="num">{num(opening)}</td></tr>{list(ins, 2)}</tbody>
            <tfoot><tr><td /><td>{tr('Total')}</td><td className="num">{num(opening + received)}</td></tr></tfoot></table></div></section>
          <section className="out"><h2><i><ArrowUpRight size={18} aria-hidden /></i>{tr('Spent')}</h2><div className="scroll grow"><table><thead><tr><th>{tr('No')}</th><th>{tr('Particulars')}</th><th className="num">{tr('Amount')}</th></tr></thead>
            <tbody>{outs.length ? list(outs, 1) : <tr><td colSpan={3} className="empty">{tr('Nothing spent on this day yet.')}</td></tr>}</tbody>
            <tfoot><tr><td /><td>{tr('Total')}</td><td className="num">{num(spent)}</td></tr></tfoot></table></div></section>
        </div>
        <dl className="figures">{[['Cash brick sales', part('sale')], ['Due collections', part('due')], ['Advance deposits', part('advance')], ['Other receipts', part('other')], ['Total payments', part('spent')]].map(([k, v]) => <div key={k}><dt>{tr(String(k))}</dt><dd>{tk(Number(v))}</dd></div>)}</dl>
        <div className="closing"><span>{tr('Cash left at the end of the day')}</span><b>{tk(closing)}</b></div>
      </div>
      {closing < 0 && <p className="notice">{tr('Cash is below zero. A receipt is probably missing, such as owner money or a loan.')}</p>}
      {close && <section className="sheet"><h2>{tr('Day closed')}</h2><p>{tr('{who} counted {a}. The book showed {b}.', { who: close.by, a: tk(close.counted), b: tk(close.computed) })} {close.counted !== close.computed && tr('The difference is {d}.', { d: tk(close.counted - close.computed) })} {close.note}</p>
        {user.role === 'ceo' && <ActionForm key={date} action={reopenDay} submit={tr('Reopen day')} quiet confirm={tr('Reopen this day and any later closed days?')} className="noprint"><input type="hidden" name="date" value={date} /></ActionForm>}</section>}
    </div>
  );
}
