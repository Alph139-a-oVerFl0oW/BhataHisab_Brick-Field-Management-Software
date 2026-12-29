import { ui } from '@/lib/ui';
import { get, requireUser, type Stock } from '@/lib/api';
import Link from 'next/link';
import type { Page } from '@/lib/access';
import { DayChart } from '@/components/DayChart';
import { HomeTiles } from '@/components/Nav';

type Overview = { today: string; last: string | null; month: string; inHand: number; in: number; out: number; dues: number | null; loans: number | null; cost: number | null; owner: number | null; stock: Stock; byDay: { date: string; spent: number }[]; byCat: { cid: string; name: string; v: number }[] };
type Me = Awaited<ReturnType<typeof requireUser>>;
export default async function OverviewPage() {
  const { tr, num, tk, day, monthName } = await ui();
  const user = await requireUser();
  const v = await get<Overview>('overview');
  const can = (p: Page) => user.access.includes(p), office = user.role !== 'employee';
  if (!office || !can('cash')) return <FieldHome today={v.today} stock={v.stock} user={user} office={office} />;
  if (!v.last) return <Empty user={user} />;
  const { today, last, month, inHand, stock, byDay, byCat } = v;
  const top = Math.max(1, stock.raw, stock.kiln, stock.ready, stock.delivered);
  const stages: [string, number, string][] = [['Raw bricks', stock.raw, 'made and still good'], ['In the kiln', stock.kiln, 'loaded, not yet unloaded'], ['Finished bricks in the field', stock.ready, 'unloaded, not yet delivered'], ['Delivered', stock.delivered, 'sent to customers']];
  return (
    <div className="stack">
      <div className="head"><div><h1>{day(today, true)}</h1><p>{last === today ? tr('Today’s cash book has entries.') : tr('Last entry in the cash book: {d}.', { d: day(last) })}</p></div>
        <div className="row"><Link className="btn" href="/cashbook">{tr('Open today’s cash book')}</Link>{can('sales') && <Link className="btn quiet" href="/sales/new">{tr('New challan')}</Link>}</div></div>
      <dl className="figures">
        <div><dt>{tr('Cash in hand')}</dt><dd>{tk(inHand)}</dd></div>
        <div><dt>{tr('Received today')}</dt><dd>{tk(v.in)}</dd></div>
        <div><dt>{tr('Spent today')}</dt><dd>{tk(v.out)}</dd></div>
        {v.dues != null && <div><dt><Link href="/dues">{tr('Customers owe')}</Link></dt><dd>{tk(v.dues)}</dd></div>}
        {v.loans != null && <div><dt><Link href="/payables">{tr('Loans to repay')}</Link></dt><dd>{tk(v.loans)}</dd></div>}
      </dl>
      <HomeTiles user={user} />
      <section className="sheet"><h2>{tr('Bricks')}</h2>
        <div className="stages">{stages.map(([k, n, hint], i) => (
          <div key={k} className={`s${i + 1}`}><div className="wall" aria-hidden="true"><i style={{ height: n > 0 ? `${Math.max(12, Math.round((n / top) * 6) * 12)}px` : 0 }} /></div><span>{tr(k)}</span><b className={n < 0 ? 'bad' : ''}>{num(n)}</b><span className="muted small">{tr(hint)}</span></div>))}
        </div>
        {(stock.raw < 0 || stock.kiln < 0 || stock.ready < 0) && <p className="bad small" style={{ marginTop: 12 }}>{tr('A negative count means an earlier stage was not recorded. Add it in Production & stock.')}</p>}
      </section>
      <div className="two">
        <section className="sheet"><h2>{tr('Spent each day')}</h2><p className="muted small">{tr('14 days up to {d}', { d: day(last) })}</p><DayChart data={byDay} /></section>
        <section className="sheet"><h2>{tr('Where money went in {m}', { m: monthName(month) })}</h2><div className="hbars">{byCat.map((c) => [
          can('reports') ? <Link key={c.cid} href={`/reports?from=${month}-01&category=${c.cid}`}>{tr(c.name)}</Link> : <span key={c.cid}>{tr(c.name)}</span>, <div key={`${c.cid}b`}><div className="bar" style={{ width: `${(c.v / byCat[0].v) * 100}%` }} /></div>, <span key={`${c.cid}v`} className="num">{tk(c.v)}</span>])}</div></section>
      </div>
      {v.cost != null && <dl className="figures"><div><dt>{tr('Owner money put in this season')}</dt><dd>{tk(v.owner)}</dd></div><div><dt>{tr('Total cost this season')}</dt><dd>{tk(v.cost)}</dd></div><div><dt><Link href="/profit">{tr('Profit & loss')}</Link></dt><dd><Link href="/profit" style={{ fontSize: 17 }}>{tr('Open report')}</Link></dd></div></dl>}
    </div>
  );
}
async function FieldHome({ today, stock, user, office }: { today: string; stock: Stock; user: Me; office: boolean }) {
  const pages = user.access;
  const { tr, num, day } = await ui();
  return (
    <div className="stack"><h1>{day(today, true)}</h1>
      <dl className="figures"><div><dt>{tr('Raw bricks')}</dt><dd>{num(stock.raw)}</dd></div><div><dt>{tr('In the kiln')}</dt><dd>{num(stock.kiln)}</dd></div><div><dt>{tr('Finished bricks in the field')}</dt><dd>{num(stock.ready)}</dd></div><div><dt>{tr('Waiting for delivery')}</dt><dd>{num(stock.waiting)}</dd></div></dl>
      <HomeTiles user={user} />
      <div className="row">{pages.includes('production') && <Link className="btn" href="/production">{tr('Add production')}</Link>}{pages.includes('deliveries') && <Link className="btn" href="/deliveries">{tr('Add a delivery')}</Link>}{office && pages.includes('sales') && <Link className="btn" href="/sales/new">{tr('New challan')}</Link>}{pages.includes('materials') && <Link className="btn quiet" href="/materials">{tr('Raw materials')}</Link>}{pages.includes('labour') && <Link className="btn quiet" href="/labour">{tr('Count a team')}</Link>}</div></div>
  );
}
async function Empty({ user }: { user: Me }) {
  const { tr } = await ui();
  return (
  <div className="stack"><h1>{tr('Start your khata')}</h1><div className="sheet"><h2>{tr('Write the first entry')}</h2><p>{tr('Money received, money spent, sales, production and dues are all written here. Balances and ledgers are worked out for you.')}</p><div className="row" style={{ marginTop: 14 }}><Link className="btn" href="/cashbook">{tr('Open today’s cash book')}</Link>{user.role === 'ceo' && <Link className="btn quiet" href="/import">{tr('Bring in the old khata')}</Link>}</div></div><HomeTiles user={user} /></div>
);
}
