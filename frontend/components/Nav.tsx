'use client';
import { useUi } from './UiProvider';
import { Prefs } from './Prefs';
import { Avatar } from './Avatar';
import { Mark, Wordmark } from './Logo';
import type { Role } from '@/lib/constants';
import type { Page } from '@/lib/access';
import { Banknote, BookOpenText, Boxes, BrickWall, CalendarClock, ChartColumn, CloudSun, Flame, FolderOpen, Hammer, HandCoins, HardHat, ListChecks, History, Landmark, LayoutDashboard, LogOut, IdCard, LibraryBig, Layers, PackageOpen, MapPin, Menu, Phone, PiggyBank, ReceiptText, RefreshCw, Route, Scale, Settings, ShoppingCart, Tractor, TrendingUp, Truck, UserCog, Users, Wallet, X, type LucideIcon } from 'lucide-react';
import { Fragment, useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { logout } from '@/app/actions';

type Item = [href: string, label: string, page?: Page | 'ceo'];
const GROUPS: Item[][] = [
  [['/', 'Overview'], ['/tasks', 'Tasks', 'tasks'], ['/documents', 'Documents', 'documents'], ['/weather', 'Weather'], ['/phones', 'Phone numbers', 'people'], ['/users', 'Users & access', 'ceo']],
  [['/sales', 'Challans', 'sales'], ['/deliveries', 'Deliveries', 'deliveries'], ['/dues', 'Due khata', 'dues'], ['/deposits', 'Advance deposits', 'dues'], ['/cashbook', 'Cash book', 'cash'], ['/payments', 'Payment khata', 'cash'], ['/payroll', 'Payroll', 'payroll'], ['/payables', 'Payables & receivables', 'dues'], ['/loans', 'Loans', 'loans']],
  [['/loads', 'Load khata', 'production'], ['/unload', 'Unload khata', 'production'], ['/stock', 'Stock khata', 'production'], ['/production', 'Production', 'production'], ['/rounds', 'Kiln rounds', 'rounds'], ['/materials', 'Raw materials', 'materials'], ['/assets', 'Goods stock', 'goods'], ['/vehicles', 'Vehicle accounts', 'vehicles'], ['/fares', 'Fare list', 'vehicles'], ['/purchases', 'Coal & purchases', 'purchases'], ['/labour', 'Labour & salary', 'labour']],
  [['/customers', 'Customers', 'people'], ['/ledger', 'Ledger', 'people'], ['/parties', 'People', 'people'], ['/advances', 'Season advances', 'advances']],
  [['/profit', 'Profit & loss', 'profit'], ['/areas', 'Sales by area', 'areas'], ['/reports', 'Reports', 'reports'], ['/activity', 'Activity log', 'activity']],
  [['/settings', 'Settings', 'ceo']],
];

const ICONS: Record<string, LucideIcon> = { '/payroll': Wallet, '/weather': CloudSun, '/phones': Phone, '/tasks': ListChecks, '/documents': FolderOpen, '/assets': Hammer, '/vehicles': Tractor, '/fares': Route, '/': LayoutDashboard, '/users': UserCog, '/sales': ReceiptText, '/deliveries': Truck, '/dues': HandCoins, '/deposits': PiggyBank, '/cashbook': BookOpenText, '/payments': Banknote, '/loads': Flame, '/unload': PackageOpen, '/stock': Layers, '/production': BrickWall, '/rounds': RefreshCw, '/materials': Boxes, '/purchases': ShoppingCart, '/labour': HardHat, '/parties': Users, '/customers': IdCard, '/ledger': LibraryBig, '/loans': Landmark, '/payables': Scale, '/advances': CalendarClock, '/profit': TrendingUp, '/areas': MapPin, '/reports': ChartColumn, '/activity': History, '/settings': Settings };

export function Nav({ user }: { user: { name: string; role: Role; designation: string | null; photo: string | null; access: Page[] } }) {
  const { tr } = useUi();
  const path = usePathname(), router = useRouter();
  const [open, setOpen] = useState(false), [, start] = useTransition();
  const item = ([href, label]: Item) => { const Icon = ICONS[href]; return (
    <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) || (href === '/cashbook' && path.startsWith('/entries')) || (href === '/dues' && path.startsWith('/receipts')) ? 'page' : undefined}><Icon size={19} aria-hidden />{tr(label)}</Link>
  ); };
  return (
    <header className="side">
      <div className="bar-top">
        <Link href="/" className="brand"><Mark /><span><Wordmark /><small>{tr('Brick field management')}</small></span></Link>
        <button className="menu-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}{open ? tr('Close') : tr('Menu')}</button>
      </div>
      <div className={open ? 'drop open' : 'drop'}>
        <Link href="/account" className="me" aria-current={path === '/account' ? 'page' : undefined} onClick={() => setOpen(false)}><Avatar name={user.name} photo={user.photo} size={42} /><span><b>{user.name}</b>{user.designation || tr(user.role)}<i>{tr('My profile')}</i></span></Link>
        <nav className="nav">{GROUPS.map((g) => g.filter(([, , page]) => !page || (page === 'ceo' ? user.role === 'ceo' : user.access.includes(page)))).filter((g) => g.length).map((g, i) => <Fragment key={i}>{i > 0 && <hr />}{g.map(item)}</Fragment>)}</nav>
        <footer><Prefs /><button className="signout" onClick={() => start(async () => { const r = await logout(); router.push(r.go!); })}><LogOut size={18} aria-hidden />{tr('Sign out')}</button></footer>
      </div>
    </header>
  );
}
