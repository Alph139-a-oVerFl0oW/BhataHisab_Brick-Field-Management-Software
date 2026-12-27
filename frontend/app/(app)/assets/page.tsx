import { ArrowUpRight, ImageIcon, PackageCheck, PackageX, Plus, SearchX, Users, Warehouse } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { date, link, number, word, type Search } from '@/lib/list';
import { Popup } from '@/components/Window';
import { Cards } from '@/components/Cards';
import { Finder, ListHead, Pager } from '@/components/Lists';
import { Delete } from '@/components/Delete';
import { GoodsForm, IssueForm, ReturnForm, StockMoveForm } from '@/components/GoodsForms';
import { deleteGoods, deleteGoodsMove } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Goods stock') });
type Goods = { id: number; name: string; category: string | null; vendor: string | null; warranty_until: string | null; file_id: number | null; thumb: string | null; total: number; stock: number; issued: number; damaged: number; lost: number; good: number; came: number; price: number | null };
type Out = { id: number; goods_id: number; date: string; qty: number; person: string; place: string | null; note: string | null; back: number };
type Move = { id: number; goods_id: number; issue_id: number | null; date: string; kind: string; qty: number; person: string | null; place: string | null; note: string | null; file_id: number | null; at: string; giver: string | null; by: string | null };
const TABS = [['', 'Overview'], ['stock', 'Stock list'], ['issued', 'Given out'], ['damaged', 'Damaged'], ['lost', 'Lost'], ['history', 'History']] as const;
const KINDS: Record<string, [string, string]> = { added: ['Added to stock', 'good'], issued: ['Given out', 'info'], returned: ['Came back good', 'good'], damaged: ['Damaged', 'warn'], lost: ['Lost', 'bad'] };
const SIZE = 20;

export default async function Assets({ searchParams }: { searchParams: Search }) {
  const { tr, num, tk, day, time } = await ui();
  const office = (await requireUser('goods')).role !== 'employee', today = todayDhaka();
  const sp = await searchParams, tab = TABS.some(([t]) => t === sp.tab) ? (sp.tab as string) : '', q = word(sp.q), cat = word(sp.cat), g = number(sp.g), kind = word(sp.kind), from = date(sp.from), to = date(sp.to);
  const { goods, out, moves } = await get<{ goods: Goods[]; out: Out[]; moves: Move[] }>('goods', tab === 'history' ? { goods: g, kind, from, to } : {});
  const of = new Map(goods.map((x) => [x.id, x])), cats = [...new Set(goods.map((x) => x.category).filter((c): c is string => Boolean(c)))].sort();
  const sum = (f: (x: Goods) => number) => goods.reduce((a, x) => a + f(x), 0), worth = (f: (x: Goods) => number) => Math.round(sum((x) => f(x) * (x.price ?? 0)));
  const hit = (...s: (string | null | undefined)[]) => !q || s.some((x) => x?.toLowerCase().includes(q.toLowerCase()));
  const pageOf = <T,>(list: T[]) => { const pages = Math.max(1, Math.ceil(list.length / SIZE)), page = Math.min(pages, Math.max(1, Number(number(sp.page) ?? 1))); return { rows: list.slice((page - 1) * SIZE, page * SIZE), pager: list.length > 0 && <Pager page={page} pages={pages} n={list.length} href={(p) => link('/assets', { tab, q, cat, g, kind, from, to, page: p })} /> }; };
  const pic = (x?: Goods) => (x?.thumb && x.file_id ? <a href={`/api/file/${x.file_id}`} target="_blank" rel="noreferrer" title={tr('Open the photo')}><img className="pic" src={`data:image/jpeg;base64,${x.thumb}`} alt={x.name} /></a> : <span className="pic"><ImageIcon size={20} aria-hidden /></span>);
  const item = (x: Goods | undefined, sub?: ReactNode) => <span className="item">{pic(x)}<span>{x && <Link href={link('/assets', { tab: 'history', g: x.id })}>{x.name}</Link>}{sub && <span className="sub">{sub}</span>}</span></span>;
  const badge = (k: string) => <span className={`badge ${KINDS[k]?.[1] ?? ''}`}>{tr(KINDS[k]?.[0] ?? k)}</span>;
  const picks = goods.map(({ id, name, stock }) => ({ id, name, stock })), form = { today, categories: cats };
  const figure = (icon: ReactNode, look: string, title: string, n: number, value?: number) => <div className={`fig ${look}`}><i>{icon}</i><div><dt>{title}</dt><dd>{num(n)}<span className="sub">{value !== undefined && office ? tk(value) : ''}</span></dd></div></div>;

  const history = (list: Move[], full: boolean) => <Cards><thead><tr><th>{tr('Date')}</th><th>{tr('Type')}</th><th>{tr('Goods')}</th><th>{tr('Details')}</th><th className="num">{tr('Quantity')}</th>{full && <th>{tr('Proof')}</th>}<th>{tr('User')}</th>{full && office && <th className="noprint" />}</tr></thead>
    <tbody>{list.map((m) => <tr key={m.id}><td>{day(m.date)}<span className="sub">{time(m.at)}</span></td><td>{badge(m.kind)}</td><td>{of.get(m.goods_id)?.name}</td><td>{[m.person && tr('to {name}', { name: m.person }), m.giver && tr('from {name}', { name: m.giver }), m.place, m.note].filter(Boolean).join(', ')}</td><td className="num strong">{num(m.qty)}</td>{full && <td>{m.file_id && <a className="chip" href={`/api/file/${m.file_id}`} target="_blank" rel="noreferrer">{tr('Open')}</a>}</td>}<td>{m.by}</td>{full && office && <td className="noprint"><Delete action={deleteGoodsMove} id={m.id} what={`${of.get(m.goods_id)?.name}, ${num(m.qty)}`} /></td>}</tr>)}
      {!list.length && <tr><td colSpan={8} className="empty">{tr('Nothing recorded yet.')}</td></tr>}</tbody></Cards>;

  let body: ReactNode;
  if (tab === 'stock') {
    const list = goods.filter((x) => (!cat || x.category === cat) && hit(x.name, x.vendor, x.category)), { rows, pager } = pageOf(list);
    body = <>
      <Finder q={q} search={tr('Name, shop or kind')} keep={{ tab }} reset={q || cat ? '/assets?tab=stock' : undefined}><label>{tr('Kind of goods')}<select name="cat" defaultValue={cat ?? ''} key={cat}><option value="">{tr('All kinds')}</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label></Finder>
      <section className="sheet"><Cards><thead><tr><th>{tr('Goods')}</th><th>{tr('Kind of goods')}</th><th className="num">{tr('Total')}</th><th className="num">{tr('In stock')}</th><th className="num">{tr('Given out')}</th><th className="num">{tr('Damaged')}</th><th className="num">{tr('Lost')}</th>{office && <th className="num">{tr('Unit price')}</th>}{office && <th className="num">{tr('Total value')}</th>}{office && <th className="noprint" />}</tr></thead>
        <tbody>{rows.map((x) => <tr key={x.id}><td>{item(x, [x.vendor, x.warranty_until && (x.warranty_until < today ? tr('warranty ended') : tr('warranty until {d}', { d: day(x.warranty_until) }))].filter(Boolean).join(', '))}</td><td>{x.category}</td><td className="num">{num(x.total)}</td><td className="num strong">{num(x.stock)}</td><td className="num">{num(x.issued)}</td><td className="num">{num(x.damaged)}</td><td className="num">{num(x.lost)}</td>{office && <td className="num">{tk(x.price)}</td>}{office && <td className="num strong">{tk(Math.round(x.total * (x.price ?? 0)))}</td>}
          {office && <td className="noprint"><span className="acts">{x.stock > 0 && <Popup label={tr('Give out')} title={tr('Give out goods')} look="link plain"><IssueForm goods={picks} id={x.id} today={today} /></Popup>}<Popup label={tr('Add or remove')} title={x.name} sub={tr('{n} in stock', { n: num(x.stock) })} look="link plain"><StockMoveForm goods={x} today={today} /></Popup><Popup label={tr('Edit')} title={tr('Edit goods')} look="link plain"><GoodsForm {...form} row={x} /></Popup><Delete action={deleteGoods} id={x.id} what={tr('{name} and its whole history', { name: x.name })} /></span></td>}</tr>)}
          {!rows.length && <tr><td colSpan={10} className="empty">{goods.length ? tr('Nothing found.') : tr('No goods yet. Add the first with “New goods”.')}</td></tr>}</tbody>
        {list.length > 0 && office && <tfoot className="widefoot"><tr><td colSpan={2}>{tr('Total')}</td><td className="num">{num(list.reduce((a, x) => a + x.total, 0))}</td><td className="num">{num(list.reduce((a, x) => a + x.stock, 0))}</td><td className="num">{num(list.reduce((a, x) => a + x.issued, 0))}</td><td className="num">{num(list.reduce((a, x) => a + x.damaged, 0))}</td><td className="num">{num(list.reduce((a, x) => a + x.lost, 0))}</td><td /><td className="num">{tk(Math.round(list.reduce((a, x) => a + x.total * (x.price ?? 0), 0)))}</td><td className="noprint" /></tr></tfoot>}</Cards>{pager}</section>
    </>;
  } else if (tab === 'issued') {
    const { rows, pager } = pageOf(out.filter((o) => hit(of.get(o.goods_id)?.name, o.person, o.place)));
    body = <>
      <Finder q={q} search={tr('Goods, person or place')} keep={{ tab }} reset={q ? '/assets?tab=issued' : undefined} />
      <section className="sheet"><Cards><thead><tr><th>{tr('Goods')}</th><th>{tr('With whom')}</th><th>{tr('Where')}</th><th>{tr('Date given')}</th><th className="num">{tr('Given')}</th><th className="num">{tr('Still with them')}</th>{office && <th className="noprint" />}</tr></thead>
        <tbody>{rows.map((o) => <tr key={o.id}><td>{item(of.get(o.goods_id), of.get(o.goods_id)?.category)}</td><td className="strong">{o.person}</td><td>{o.place}{o.note && <span className="sub">{o.note}</span>}</td><td>{day(o.date)}</td><td className="num">{num(o.qty)}</td><td className="num strong">{num(o.qty - o.back)}</td>{office && <td className="noprint"><span className="acts"><Popup label={tr('Take back')} title={tr('Goods come back')} sub={`${of.get(o.goods_id)?.name}, ${o.person}`} look="link plain"><ReturnForm issue={{ id: o.id, left: o.qty - o.back }} today={today} /></Popup>{!o.back && <Delete action={deleteGoodsMove} id={o.id} what={`${of.get(o.goods_id)?.name}, ${o.person}`} />}</span></td>}</tr>)}
          {!rows.length && <tr><td colSpan={7} className="empty">{q ? tr('Nothing found.') : tr('Nobody has any goods now.')}</td></tr>}</tbody></Cards>{pager}</section>
    </>;
  } else if (tab === 'damaged' || tab === 'lost') {
    const { rows, pager } = pageOf(goods.filter((x) => x[tab] > 0));
    body = <section className="sheet"><Cards><thead><tr><th>{tr('Goods')}</th><th>{tr('Kind of goods')}</th><th className="num">{tab === 'lost' ? tr('Lost') : tr('Damaged')}</th>{office && <th className="num">{tr('Loss')}</th>}<th className="noprint" /></tr></thead>
      <tbody>{rows.map((x) => <tr key={x.id}><td>{item(x, x.vendor)}</td><td>{x.category}</td><td className="num strong">{num(x[tab])}</td>{office && <td className="num bad strong">{tk(Math.round(x[tab] * (x.price ?? 0)))}</td>}<td className="noprint"><Link className="chip" href={link('/assets', { tab: 'history', g: x.id, kind: tab })}>{tr('When and how')}</Link></td></tr>)}
        {!rows.length && <tr><td colSpan={5} className="empty">{tab === 'lost' ? tr('Nothing is lost.') : tr('Nothing is damaged.')}</td></tr>}</tbody></Cards>{pager}</section>;
  } else if (tab === 'history') {
    const { rows, pager } = pageOf(moves), one = g ? of.get(Number(g)) : undefined, list = one ? [one] : goods, n = (f: (x: Goods) => number) => list.reduce((a, x) => a + f(x), 0);
    body = <>
      <dl className="figures"><div><dt>{tr('Came back')}</dt><dd>{num(n((x) => x.came))}</dd></div><div><dt>{tr('Good')}</dt><dd className="good">{num(n((x) => x.good))}</dd></div><div><dt>{tr('Damaged')}</dt><dd>{num(n((x) => x.damaged))}</dd></div><div><dt>{tr('Lost')}</dt><dd className="bad">{num(n((x) => x.lost))}</dd></div></dl>
      <Finder from={from ?? null} to={to ?? null} keep={{ tab }} reset={g || kind || from || to ? '/assets?tab=history' : undefined}><label>{tr('Goods')}<select name="g" defaultValue={g ?? ''} key={`g${g}`}><option value="">{tr('All goods')}</option>{goods.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>{tr('Type')}<select name="kind" defaultValue={kind ?? ''} key={`k${kind}`}><option value="">{tr('All types')}</option>{Object.entries(KINDS).map(([k, [v]]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label></Finder>
      <section className="sheet">{history(rows, true)}{pager}</section>
    </>;
  } else {
    body = <>
      <dl className="figures">{figure(<Warehouse size={22} aria-hidden />, '', tr('All goods'), sum((x) => x.total), worth((x) => x.total))}{figure(<PackageCheck size={22} aria-hidden />, 'good', tr('In stock now'), sum((x) => x.stock), worth((x) => x.stock))}{figure(<Users size={22} aria-hidden />, '', tr('Given out'), sum((x) => x.issued), worth((x) => x.issued))}{figure(<PackageX size={22} aria-hidden />, 'warn', tr('Damaged'), sum((x) => x.damaged), worth((x) => x.damaged))}{figure(<SearchX size={22} aria-hidden />, 'bad', tr('Lost'), sum((x) => x.lost), worth((x) => x.lost))}</dl>
      <section className="sheet"><div className="head" style={{ marginBottom: 12 }}><h2>{tr('Latest in and out')}</h2>{moves.length > 10 && <Link className="chip" href="/assets?tab=history">{tr('See all')}</Link>}</div>{history(moves.slice(0, 10), false)}</section>
    </>;
  }
  return (
    <div className="stack"><ListHead title={tr('Goods stock')} sub={tr('Tools, machines and other goods: what you have and who has it.')} tabs={TABS.map(([t, label]) => [link('/assets', { tab: t }), tr(label), t === tab])}>
      {office && <Popup label={tr('Give out')} title={tr('Give out goods')} look="btn soft" icon={<ArrowUpRight size={18} aria-hidden />}><IssueForm goods={picks} today={today} /></Popup>}
      {office && <Popup label={tr('New goods')} sub={tr('Details and a photo of what was bought.')} icon={<Plus size={18} aria-hidden />}><GoodsForm {...form} /></Popup>}</ListHead>
      {body}
    </div>
  );
}
