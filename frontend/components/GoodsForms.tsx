'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { DocumentInput } from './DocumentInput';
import { typed } from '@/lib/format';
import { moveGoods, returnGoods, saveGoods } from '@/app/actions';

export type Pick = { id: number; name: string; stock: number };
type Row = { id: number; name: string; category: string | null; vendor: string | null; warranty_until: string | null };

/** New goods, or a correction of their details. */
export function GoodsForm({ row, today, categories }: { row?: Row; today: string; categories: string[] }) {
  const { tr } = useUi();
  return <ActionForm action={saveGoods} submit={row ? tr('Save changes') : tr('Add to stock')} clear={!row}><GoodsFields row={row} today={today} categories={categories} /></ActionForm>;
}
function GoodsFields({ row, today, categories }: { row?: Row; today: string; categories: string[] }) {
  const { tr, tk } = useUi();
  const [qty, setQty] = useState(''), [price, setPrice] = useState(''), [warranty, setWarranty] = useState(Boolean(row?.warranty_until));
  return (
    <div className="fields">
      {row && <input type="hidden" name="id" value={row.id} />}
      <label className="wide">{tr('Name of the goods')}<input name="name" required maxLength={120} autoComplete="off" defaultValue={row?.name} placeholder={tr('for example: spade, water pump')} /></label>
      <label>{tr('Kind of goods')}<input name="category" maxLength={80} autoComplete="off" list="goods-kinds" defaultValue={row?.category ?? ''} placeholder={tr('for example: tools')} /><datalist id="goods-kinds">{categories.map((c) => <option key={c} value={c} />)}</datalist></label>
      <label>{tr('Bought from')}<input name="vendor" maxLength={120} autoComplete="off" defaultValue={row?.vendor ?? ''} placeholder={tr('Shop or person')} /></label>
      {!row && <>
        <label>{tr('Quantity')}<input name="qty" inputMode="decimal" required autoComplete="off" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
        <label>{tr('Unit price')}<input name="price" inputMode="decimal" autoComplete="off" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        <label className="wide">{tr('Date')}<input type="date" name="date" required defaultValue={today} /></label>
        <div className="result"><span>{tr('Total value')}</span><b>{tk(typed(qty) * typed(price))}</b></div>
      </>}
      <DocumentInput label={row ? tr('New photo') : tr('Photo of the goods')} photo />
      <label className="check wide"><input type="checkbox" checked={warranty} onChange={(e) => setWarranty(e.target.checked)} />{tr('It has a warranty')}</label>
      {warranty && <label className="wide">{tr('Warranty until')}<input type="date" name="warranty_until" required defaultValue={row?.warranty_until ?? ''} /></label>}
    </div>
  );
}

/** Giving goods to someone. */
export function IssueForm({ goods, id, today }: { goods: Pick[]; id?: number; today: string }) {
  const { tr } = useUi();
  return <ActionForm action={moveGoods} submit={tr('Give out')}><input type="hidden" name="kind" value="issued" /><IssueFields goods={goods} id={id} today={today} /></ActionForm>;
}
function IssueFields({ goods, id, today }: { goods: Pick[]; id?: number; today: string }) {
  const { tr, num } = useUi();
  const [pick, setPick] = useState(id ? String(id) : ''), [qty, setQty] = useState('');
  const g = goods.find((x) => String(x.id) === pick), left = g ? g.stock - typed(qty) : 0;
  return (
    <div className="fields">
      <label className="wide">{tr('Goods')}<select name="goods_id" required value={pick} onChange={(e) => setPick(e.target.value)}><option value="">{tr('Choose the goods')}</option>{goods.filter((x) => x.stock > 0 || x.id === id).map((x) => <option key={x.id} value={x.id}>{x.name} ({tr('{n} in stock', { n: num(x.stock) })})</option>)}</select></label>
      <label>{tr('Given to')}<input name="person" required maxLength={120} autoComplete="off" placeholder={tr('Write the name')} /></label>
      <label>{tr('Where it is used')}<input name="place" maxLength={160} autoComplete="off" placeholder={tr('for example: kiln, field 2')} /></label>
      <label>{tr('Quantity')}<input name="qty" inputMode="decimal" required autoComplete="off" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={today} /></label>
      {g && <div className="result"><span>{tr('Left in stock')}</span><b className={left < 0 ? 'bad' : ''}>{num(left)}</b></div>}
      <label className="wide">{tr('Note')}{' '}<span className="hint">{tr('if any')}</span><input name="note" maxLength={300} autoComplete="off" /></label>
    </div>
  );
}

/** More of the same goods, or some that broke or got lost while in stock. */
export function StockMoveForm({ goods, today }: { goods: Pick; today: string }) {
  const { tr } = useUi();
  return <ActionForm action={moveGoods} submit={tr('Save')}><input type="hidden" name="goods_id" value={goods.id} /><StockMoveFields goods={goods} today={today} /></ActionForm>;
}
function StockMoveFields({ goods, today }: { goods: Pick; today: string }) {
  const { tr, num } = useUi();
  const [kind, setKind] = useState('added'), [qty, setQty] = useState('');
  const left = goods.stock + (kind === 'added' ? 1 : -1) * typed(qty);
  return (
    <div className="fields">
      <label className="wide">{tr('What happened?')}<select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}><option value="added">{tr('More were bought')}</option><option value="damaged">{tr('Some broke in the store')}</option><option value="lost">{tr('Some were lost from the store')}</option></select></label>
      <label>{tr('Quantity')}<input name="qty" inputMode="decimal" required autoComplete="off" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
      {kind === 'added' && <label>{tr('Unit price')}<input name="price" inputMode="decimal" autoComplete="off" /></label>}
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={today} /></label>
      <label className="wide">{tr('Note')}{' '}<span className="hint">{tr('if any')}</span><input name="note" maxLength={300} autoComplete="off" /></label>
      <div className="result"><span>{tr('Then in stock')}</span><b className={left < 0 ? 'bad' : ''}>{num(left)}</b></div>
      <DocumentInput label={kind === 'added' ? tr('Receipt or document') : tr('Photo as proof')} />
    </div>
  );
}

/** What came back from someone: good, broken or lost. */
export function ReturnForm({ issue, today }: { issue: { id: number; left: number }; today: string }) {
  const { tr } = useUi();
  return <ActionForm action={returnGoods} submit={tr('Save return')}><input type="hidden" name="issue_id" value={issue.id} /><ReturnFields left={issue.left} today={today} /></ActionForm>;
}
function ReturnFields({ left, today }: { left: number; today: string }) {
  const { tr, num } = useUi();
  const [n, setN] = useState({ good: String(left), damaged: '', lost: '' });
  const still = left - typed(n.good) - typed(n.damaged) - typed(n.lost);
  const box = (k: 'good' | 'damaged' | 'lost', label: string) => <label>{label}<input name={k} inputMode="decimal" autoComplete="off" value={n[k]} onChange={(e) => setN({ ...n, [k]: e.target.value })} /></label>;
  return (
    <div className="fields three">
      {box('good', tr('Came back good'))}{box('damaged', tr('Damaged'))}{box('lost', tr('Lost'))}
      <div className="result"><span>{tr('Still with them')}</span><b className={still < 0 ? 'bad' : ''}>{num(still)}</b></div>
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={today} /></label>
      <label className="two-of">{tr('Note')}{' '}<span className="hint">{tr('if any')}</span><input name="note" maxLength={300} autoComplete="off" /></label>
      <DocumentInput label={tr('Photo as proof')} photo />
    </div>
  );
}
