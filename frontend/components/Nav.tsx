'use client';
import { useUi } from './UiProvider';
import { Prefs } from './Prefs';
import { Avatar } from './Avatar';
import { Mark, Wordmark } from './Logo';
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
  [['/users', 'Users & shifts', ['ceo']], ['/import', 'Import Excel', ['ceo']], ['/settings', 'Settings', ['ceo']]],
];

export function Nav({ user }: { user: { name: string; role: Role; designation: string | null; photo: string | null } }) {
  const { tr } = useUi();
  const path = usePathname(), router = useRouter();
  const [open, setOpen] = useState(false), [, start] = useTransition();
  const item = ([href, label]: Item) => (
    <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) || (href === '/cashbook' && path.startsWith('/entries')) ? 'page' : undefined}>{tr(label)}</Link>
  );
  return (
    <header className="side">
      <div className="bar-top">
        <Link href="/" className="brand"><Mark /><span><Wordmark /><small>{tr('Brick field management')}</small></span></Link>
        <button className="menu-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? tr('Close') : tr('Menu')}</button>
      </div>
      <div className={open ? 'drop open' : 'drop'}>
        <nav className="nav">{GROUPS.map((g) => g.filter(([, , who]) => !who || who.includes(user.role))).filter((g) => g.length).map((g, i) => <Fragment key={i}>{i > 0 && <hr />}{g.map(item)}</Fragment>)}</nav>
        <footer><Prefs /><Link href="/account" className="me" onClick={() => setOpen(false)}><Avatar name={user.name} photo={user.photo} size={38} /><span><b>{user.name}</b>{user.designation || tr(user.role)}</span></Link><button onClick={() => start(async () => { const r = await logout(); router.push(r.go!); })}>{tr('Sign out')}</button></footer>
      </div>
    </header>
  );
}
