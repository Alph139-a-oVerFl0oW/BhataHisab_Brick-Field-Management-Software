'use client';
import { useUi } from './UiProvider';
import { Prefs } from './Prefs';
import { Avatar } from './Avatar';
import { Mark, Wordmark } from './Logo';
import type { Role } from '@/lib/constants';
import type { Page } from '@/lib/access';
import { Banknote, BookOpenText, Boxes, BrickWall, CalendarClock, ChartColumn, ChevronDown, CloudSun, Flame, FolderOpen, Hammer, HandCoins, HardHat, ListChecks, History, LayoutDashboard, LogOut, IdCard, LibraryBig, Layers, LayoutGrid, PackageOpen, MapPin, Menu, Phone, PiggyBank, ReceiptText, RefreshCw, Route, Scale, Settings, ShoppingCart, Tractor, TrendingUp, Truck, UserCog, Users, Wallet, X, type LucideIcon } from 'lucide-react';
import { Fragment, useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { logout } from '@/app/actions';

type Item = [href: string, label: string, page?: Page | 'ceo'];
const GROUPS: Item[][] = [
  [['/', 'Overview'], ['/tasks', 'Tasks', 'tasks'], ['/documents', 'Documents', 'documents'], ['/weather', 'Weather'], ['/phones', 'Phone numbers', 'people'], ['/users', 'Users & access', 'ceo']],
  [['/sales', 'Challans', 'sales'], ['/deliveries', 'Deliveries', 'deliveries'], ['/dues', 'Due khata', 'dues'], ['/deposits', 'Advance deposits', 'dues'], ['/cashbook', 'Cash book', 'cash'], ['/payments', 'Payment khata', 'cash'], ['/payroll', 'Payroll', 'payroll'], ['/payables', 'Payables & receivables', 'loans']],
  [['/loads', 'Load khata', 'production'], ['/unload', 'Unload khata', 'production'], ['/stock', 'Stock khata', 'production'], ['/production', 'Production', 'production'], ['/rounds', 'Kiln rounds', 'rounds'], ['/materials', 'Raw materials', 'materials'], ['/assets', 'Goods stock', 'goods'], ['/vehicles', 'Vehicle accounts', 'vehicles'], ['/fares', 'Fare list', 'vehicles'], ['/purchases', 'Coal & purchases', 'purchases'], ['/labour', 'Labour & salary', 'labour']],
  [['/customers', 'Customers', 'people'], ['/ledger', 'Ledger', 'people'], ['/parties', 'People', 'people'], ['/advances', 'Season advances', 'advances']],
  [['/profit', 'Profit & loss', 'profit'], ['/areas', 'Sales by area', 'areas'], ['/reports', 'Reports', 'reports'], ['/activity', 'Activity log', 'activity']],
  [['/settings', 'Settings', 'ceo']],
];

const ICONS: Record<string, LucideIcon> = { '/payroll': Wallet, '/weather': CloudSun, '/phones': Phone, '/tasks': ListChecks, '/documents': FolderOpen, '/assets': Hammer, '/vehicles': Tractor, '/fares': Route, '/': LayoutDashboard, '/users': UserCog, '/sales': ReceiptText, '/deliveries': Truck, '/dues': HandCoins, '/deposits': PiggyBank, '/cashbook': BookOpenText, '/payments': Banknote, '/loads': Flame, '/unload': PackageOpen, '/stock': Layers, '/production': BrickWall, '/rounds': RefreshCw, '/materials': Boxes, '/purchases': ShoppingCart, '/labour': HardHat, '/parties': Users, '/customers': IdCard, '/ledger': LibraryBig, '/payables': Scale, '/advances': CalendarClock, '/profit': TrendingUp, '/areas': MapPin, '/reports': ChartColumn, '/activity': History, '/settings': Settings };

type Who = { role: Role; access: Page[] };
const allowed = (user: Who) => ([, , page]: Item) => !page || (page === 'ceo' ? user.role === 'ceo' : user.access.includes(page));
const here = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`)) || (href === '/cashbook' && path.startsWith('/entries')) || (href === '/dues' && path.startsWith('/receipts'));

/* On a phone the same pages are tiles, the daily ones first. */
const [OFFICE, MONEY, FIELD, PEOPLE, REPORTS, LAST] = GROUPS;
const SECTIONS: [string, Item[]][] = [['Sales & money', [OFFICE[0], ...MONEY]], ['Field work', FIELD], ['People', PEOPLE], ['Reports', REPORTS], ['Office', [...OFFICE.slice(1), ...LAST]]];
const FIRST = ['/sales', '/deliveries', '/dues', '/cashbook', '/payments', '/loads', '/unload', '/stock', '/tasks', '/production', '/materials', '/weather', '/customers', '/payables', '/documents'];
const CHALLANS: [string, string][] = [['/sales', 'Today’s challans'], ['/sales?show=waiting', 'Advance challans'], ['/sales?show=all', 'All challans']];
const OPEN = 'bh-menu';

function Tile({ item: [href, label], current, go }: { item: Item; current?: boolean; go?: () => void }) {
  const { tr } = useUi(), Icon = ICONS[href];
  return <Link href={href} className="tile" onClick={go} aria-current={current ? 'page' : undefined}><Icon size={26} strokeWidth={1.8} aria-hidden /><span>{tr(label)}</span></Link>;
}

/** The menu of a phone: every page as a tile. */
function Tiles({ user, path, go }: { user: Who; path: string; go: () => void }) {
  const { tr } = useUi();
  const [more, setMore] = useState(false);
  return <nav className="menu-tiles" aria-label={tr('Menu')}>{SECTIONS.map(([name, list]) => { const own = list.filter(allowed(user)); return own.length > 0 && (
    <section key={name}><h2>{tr(name)}</h2><div className="tiles">{own.map((it) => it[0] !== '/sales' ? <Tile key={it[0]} item={it} current={here(path, it[0])} go={go} /> : (
      <Fragment key="/sales"><button type="button" className="tile" aria-expanded={more} aria-current={here(path, '/sales') ? 'page' : undefined} onClick={() => setMore(!more)}><ReceiptText size={26} strokeWidth={1.8} aria-hidden /><span>{tr(it[1])}</span><ChevronDown className="turn" size={16} aria-hidden /></button>
        {more && <div className="subtiles">{CHALLANS.map(([href, label]) => <Link key={href} href={href} onClick={go}>{tr(label)}</Link>)}</div>}</Fragment>))}</div></section>); })}</nav>;
}

/** The pages used most, on the first page of a phone. The last tile opens the whole menu. */
export function HomeTiles({ user }: { user: Who }) {
  const { tr } = useUi(), all = GROUPS.flat().filter(allowed(user));
  const list = FIRST.map((h) => all.find(([href]) => href === h)).filter((x): x is Item => !!x).slice(0, 8);
  return <nav className="tiles home-tiles noprint" aria-label={tr('Daily work')}>{list.map((it) => <Tile key={it[0]} item={it} />)}<button type="button" className="tile" onClick={() => window.dispatchEvent(new Event(OPEN))}><LayoutGrid size={26} strokeWidth={1.8} aria-hidden /><span>{tr('All pages')}</span></button></nav>;
}

export function Nav({ user }: { user: { name: string; role: Role; designation: string | null; photo: string | null; access: Page[] } }) {
  const { tr } = useUi();
  const path = usePathname(), router = useRouter();
  const [open, setOpen] = useState(false), [, start] = useTransition();
  useEffect(() => {
    const show = () => setOpen(true), esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener(OPEN, show); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener(OPEN, show); window.removeEventListener('keydown', esc); };
  }, []);
  const item = ([href, label]: Item) => { const Icon = ICONS[href]; return (
    <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={here(path, href) ? 'page' : undefined}><Icon size={19} aria-hidden />{tr(label)}</Link>
  ); };
  return (
    <header className="side">
      <div className="bar-top">
        <Link href="/" className="brand"><Mark /><span><Wordmark /><small>{tr('Brick field management')}</small></span></Link>
        <button className="menu-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}{open ? tr('Close') : tr('Menu')}</button>
      </div>
      <div className={open ? 'drop open' : 'drop'}>
        <Link href="/account" className="me" aria-current={path === '/account' ? 'page' : undefined} onClick={() => setOpen(false)}><Avatar name={user.name} photo={user.photo} size={42} /><span><b>{user.name}</b>{user.designation || tr(user.role)}<i>{tr('My profile')}</i></span></Link>
        <Tiles user={user} path={path} go={() => setOpen(false)} />
        <nav className="nav">{GROUPS.map((g) => g.filter(allowed(user))).filter((g) => g.length).map((g, i) => <Fragment key={i}>{i > 0 && <hr />}{g.map(item)}</Fragment>)}</nav>
        <footer><Prefs /><button className="signout" onClick={() => start(async () => { const r = await logout(); router.push(r.go!); })}><LogOut size={18} aria-hidden />{tr('Sign out')}</button></footer>
      </div>
    </header>
  );
}
