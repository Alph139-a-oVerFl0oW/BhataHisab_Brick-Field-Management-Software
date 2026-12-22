'use client';
import { useUi } from './UiProvider';
import { Prefs } from './Prefs';
import { OFFICE, PROFIT, type Role } from '@/lib/constants';
import { Fragment, useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { logout } from '@/app/actions';

type Item = [href: string, label: string, who?: Role[]];
const GROUPS: Item[][] = [
  [['/', 'Overview'], ['/cashbook', 'Cash book', OFFICE], ['/sales', 'Brick sales', OFFICE], ['/deliveries', 'Deliveries'], ['/dues', 'Dues & SMS', OFFICE]],
  [['/production', 'Production & stock'], ['/rounds', 'Kiln rounds'], ['/materials', 'Raw materials'], ['/purchases', 'Coal & purchases', OFFICE], ['/labour', 'Labour & salary']],
  [['/parties', 'People & ledgers', OFFICE], ['/loans', 'Loans', OFFICE], ['/advances', 'Season advances', PROFIT]],
  [['/profit', 'Profit & loss', PROFIT], ['/areas', 'Sales by area', OFFICE], ['/reports', 'Reports', OFFICE], ['/activity', 'Activity log', OFFICE]],
  [['/import', 'Import Excel', ['ceo']], ['/settings', 'Settings', ['ceo']]],
];

export function Nav({ company, user, season, seasons }: { company: string; user: { name: string; role: Role }; season: number; seasons: { id: number; name: string }[] }) {
  const { tr } = useUi();
  const path = usePathname(), router = useRouter();
  const [open, setOpen] = useState(false), [, start] = useTransition();
  const item = ([href, label]: Item) => (
    <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) || (href === '/cashbook' && path.startsWith('/entries')) ? 'page' : undefined}>{tr(label)}</Link>
  );
  return (
    <header className="side">
      <div className="bar-top">
        <div className="brand">{company}<span>{tr('Brick field management')}</span></div>
        <button className="menu-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? tr('Close') : tr('Menu')}</button>
      </div>
      <div className={open ? 'drop open' : 'drop'}>
        {seasons.length > 0 && <label className="season">{tr('Season')}<select value={season} onChange={(e) => { document.cookie = `bh_season=${e.target.value}; path=/; max-age=31536000; samesite=lax`; router.refresh(); }}>{seasons.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
        <nav className="nav">{GROUPS.map((g) => g.filter(([, , who]) => !who || who.includes(user.role))).filter((g) => g.length).map((g, i) => <Fragment key={i}>{i > 0 && <hr />}{g.map(item)}</Fragment>)}</nav>
        <footer><Prefs />{user.name}, {tr(user.role)}<br /><button onClick={() => start(async () => { const r = await logout(); router.push(r.go!); })}>{tr('Sign out')}</button></footer>
      </div>
    </header>
  );
}
