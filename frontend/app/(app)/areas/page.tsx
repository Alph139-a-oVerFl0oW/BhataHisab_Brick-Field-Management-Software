import { ui } from '@/lib/ui';
import { get, getSeason, requireUser } from '@/lib/api';
import { OFFICE } from '@/lib/constants';
import { PrintButton } from '@/components/Print';

export const generateMetadata = async () => ({ title: (await ui()).tr('Sales by area') });
export default async function Areas() {
  const { tr, num, tk } = await ui();
  await requireUser(OFFICE);
  const [{ rows }, { season }] = await Promise.all([get<{ rows: { area: string; n: number; bricks: number; total: number; paid: number }[] }>('areas'), getSeason()]);
  const s = (k: 'n' | 'bricks' | 'total' | 'paid') => rows.reduce((a, r) => a + r[k], 0);
  return (
    <div className="stack"><div className="head"><div><h1>{tr('Sales by area')}</h1><p>{tr('Season {name}', { name: season.name })}</p></div><PrintButton /></div>
      <div className="sheet scroll"><table><thead><tr><th>{tr('Area')}</th><th className="num">{tr('Challans')}</th><th className="num">{tr('Bricks')}</th><th className="num">{tr('Total sale')}</th><th className="num">{tr('Received')}</th><th className="num">{tr('Due')}</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.area}><td>{r.area || tr('Area not written')}<div className="hbars" style={{ display: 'block', marginTop: 4 }} aria-hidden="true"><div className="bar" style={{ width: `${(r.total / rows[0].total) * 100}%`, height: 8 }} /></div></td><td className="num">{num(r.n)}</td><td className="num">{num(r.bricks)}</td><td className="num strong">{tk(r.total)}</td><td className="num">{tk(r.paid)}</td><td className="num">{tk(r.total - r.paid)}</td></tr>)}
          {!rows.length && <tr><td colSpan={6} className="empty">{tr('No sales in this season yet.')}</td></tr>}</tbody>
        <tfoot><tr><td>{tr('Total')}</td><td className="num">{num(s('n'))}</td><td className="num">{num(s('bricks'))}</td><td className="num">{tk(s('total'))}</td><td className="num">{tk(s('paid'))}</td><td className="num">{tk(s('total') - s('paid'))}</td></tr></tfoot></table></div></div>
  );
}
