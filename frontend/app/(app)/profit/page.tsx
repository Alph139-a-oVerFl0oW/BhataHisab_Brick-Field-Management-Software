import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser, type Season } from '@/lib/api';
import { PROFIT } from '@/lib/constants';
import { PrintButton } from '@/components/Print';

export const generateMetadata = async () => ({ title: (await ui()).tr('Profit & loss') });
type Line = { cid: string; name: string; v: number };
export default async function Profit() {
  const { tr, num, tk, day } = await ui();
  await requireUser(PROFIT);
  const p = await get<{ season: Season; income: Line[]; cost: Line[]; ahead: number; openAdvances: number; unpaid: number; bricks: number; ready: number; raw: number }>('profit');
  const sum = (l: Line[]) => Math.round(l.reduce((a, x) => a + x.v, 0) * 100) / 100, inc = sum(p.income), cost = sum(p.cost), net = Math.round((inc - cost) * 100) / 100;
  const table = (title: string, l: Line[], total: number) => <section className="sheet scroll"><h2>{title}</h2><table><tbody>{l.map((x) => <tr key={x.cid}><td><Link className="plain" href={x.cid === 'sale' ? '/sales' : `/reports?category=${x.cid}`}>{tr(x.name)}</Link></td><td className="num">{num(x.v)}</td></tr>)}</tbody><tfoot><tr><td>{tr('Total')}</td><td className="num">{tk(total)}</td></tr></tfoot></table></section>;
  return (
    <div className="stack"><div className="head"><div><h1>{tr('Profit & loss')}</h1><p>{tr('Season {name}', { name: p.season.name })}, {day(p.season.from)} – {day(p.season.to)}</p></div><PrintButton /></div>
      <section className="sheet"><h2>{net < 0 ? tr('Loss so far') : tr('Profit so far')}</h2><p className={`profit ${net < 0 ? 'bad' : 'good'}`}>{tk(Math.abs(net))}</p>
        <p style={{ marginTop: 8 }}>{tr('{raw} raw bricks and {ready} finished bricks are still in stock. Their value is not counted as income until they are sold.', { raw: num(p.raw), ready: num(p.ready) })}</p></section>
      <div className="two">{table(tr('Income'), p.income, inc)}{table(tr('Cost'), p.cost, cost)}</div>
      <section className="sheet"><h2>{tr('How this is counted')}</h2><ul style={{ margin: 0, paddingLeft: 20 }}>
        <li>{tr('A sale counts on the day of the challan, also when money is still due.')}</li>
        <li>{tr('A person’s cost is the work or bills you record for them. If none is recorded, the money paid counts instead.')}</li>
        {p.openAdvances > 0 && <li>{tr('{n} of advances is counted as cost, because no work is recorded for those people yet.', { n: tk(p.openAdvances) })}</li>}
        {p.ahead > 0 && <li>{tr('{n} paid ahead of recorded work is not counted as cost.', { n: tk(p.ahead) })}</li>}
        {p.unpaid > 0 && <li>{tr('{n} of recorded work and bills is not paid yet, but counts as cost.', { n: tk(p.unpaid) })}</li>}
        <li>{tr('Owner money and loans are not income or cost.')}</li></ul></section>
    </div>
  );
}
