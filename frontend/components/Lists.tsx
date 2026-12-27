import { Search } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ui } from '@/lib/ui';
import { getSettings } from '@/lib/api';
import { PrintButton } from './Print';

type Tab = [href: string, label: string, on: boolean];
/** The title of a list with its lists side by side, and the company name on paper. */
export async function ListHead({ title, sub, tabs, children }: { title: string; sub?: string; tabs?: Tab[]; children?: ReactNode }) {
  const [{ tr }, co] = await Promise.all([ui(), getSettings()]);
  return <>
    <div className="head"><div><p className="printonly strong">{co.company}</p><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="row noprint">{children}<PrintButton /></div></div>
    {tabs && <nav className="tabs noprint" aria-label={tr('Lists')}>{tabs.map(([href, label, on]) => <Link key={href} href={href} aria-current={on || undefined}>{label}</Link>)}</nav>}
  </>;
}

/** Search and dates. Everything stays in the address, so a list can be opened again as it was. */
export async function Finder({ q, from, to, search, keep = {}, one, reset, children }: { q?: string; from?: string | null; to?: string | null; search?: string; keep?: Record<string, string | undefined>; one?: boolean; reset?: string; children?: ReactNode }) {
  const { tr } = await ui();
  return (
    <form className="filter noprint">
      {Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
      {search && <label className="grow">{tr('Search')}<span className="searchbox"><Search size={18} aria-hidden /><input type="search" name="q" defaultValue={q} key={q} placeholder={search} maxLength={80} /></span></label>}
      {from !== undefined && <label>{one ? tr('Date') : tr('From')}<input type="date" name="from" defaultValue={from ?? ''} key={from} /></label>}
      {to !== undefined && !one && <label>{tr('To')}<input type="date" name="to" defaultValue={to ?? ''} key={`to${to}`} /></label>}
      {children}
      <button className="btn quiet">{tr('Show')}</button>
      {reset && <Link href={reset} className="btn quiet">{tr('Clear')}</Link>}
    </form>
  );
}

export async function Pager({ page, pages, n, href }: { page: number; pages: number; n: number; href: (p: number) => string }) {
  const { tr, num } = await ui();
  return <div className="pager noprint"><span className="muted">{tr('{n} in total', { n: num(n) })}{pages > 1 && `, ${tr('page {a} of {b}', { a: num(page), b: num(pages) })}`}</span>
    {pages > 1 && <span className="row">{page > 1 && <Link className="btn quiet" href={href(page - 1)}>{tr('Previous')}</Link>}{page < pages && <Link className="btn quiet" href={href(page + 1)}>{tr('Next')}</Link>}</span>}</div>;
}
