'use client';
import { useUi } from './UiProvider';
import { Prefs } from './Prefs';
import { Avatar } from './Avatar';
import { Mark, Wordmark } from './Logo';
import type { Role } from '@/lib/constants';
import type { Page } from '@/lib/access';
import { Fragment, useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { logout } from '@/app/actions';

type Item = [href: string, label: string, page?: Page | 'ceo'];
const GROUPS: Item[][] = [
  [['/', 'Overview'], ['/users', 'Users & access', 'ceo']],
  [['/sales', 'Challans', 'sales'], ['/deliveries', 'Deliveries', 'deliveries'], ['/dues', 'Due khata', 'dues'], ['/deposits', 'Advance deposits', 'dues'], ['/cashbook', 'Cash book', 'cash'], ['/payments', 'Payment khata', 'cash']],
  [['/loads', 'Load khata', 'production'], ['/production', 'Production & stock', 'production'], ['/rounds', 'Kiln rounds', 'rounds'], ['/materials', 'Raw materials', 'materials'], ['/purchases', 'Coal & purchases', 'purchases'], ['/labour', 'Labour & salary', 'labour']],
  [['/parties', 'People & ledgers', 'people'], ['/loans', 'Loans', 'loans'], ['/advances', 'Season advances', 'advances']],
  [['/profit', 'Profit & loss', 'profit'], ['/areas', 'Sales by area', 'areas'], ['/reports', 'Reports', 'reports'], ['/activity', 'Activity log', 'activity']],
  [['/settings', 'Settings', 'ceo']],
];

export function Nav({ user }: { user: { name: string; role: Role; designation: string | null; photo: string | null; access: Page[] } }) {
  const { tr } = useUi();
  const path = usePathname(), router = useRouter();
  const [open, setOpen] = useState(false), [, start] = useTransition();
  const item = ([href, label]: Item) => (
    <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) || (href === '/cashbook' && path.startsWith('/entries')) || (href === '/dues' && path.startsWith('/receipts')) ? 'page' : undefined}>{tr(label)}</Link>
  );
  return (
    <header className="side">
      <div className="bar-top">
        <Link href="/" className="brand"><Mark /><span><Wordmark /><small>{tr('Brick field management')}</small></span></Link>
        <button className="menu-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? tr('Close') : tr('Menu')}</button>
      </div>
      <div className={open ? 'drop open' : 'drop'}>
        <Link href="/account" className="me" aria-current={path === '/account' ? 'page' : undefined} onClick={() => setOpen(false)}><Avatar name={user.name} photo={user.photo} size={42} /><span><b>{user.name}</b>{user.designation || tr(user.role)}<i>{tr('My profile')}</i></span></Link>
        <nav className="nav">{GROUPS.map((g) => g.filter(([, , page]) => !page || (page === 'ceo' ? user.role === 'ceo' : user.access.includes(page)))).filter((g) => g.length).map((g, i) => <Fragment key={i}>{i > 0 && <hr />}{g.map(item)}</Fragment>)}</nav>
        <footer><Prefs /><button onClick={() => start(async () => { const r = await logout(); router.push(r.go!); })}>{tr('Sign out')}</button></footer>
      </div>
    </header>
  );
}
