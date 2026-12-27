import { Plus } from 'lucide-react';
import { Popup } from '@/components/Window';
import { ui } from '@/lib/ui';
import { get, getFormData, requireUser } from '@/lib/api';
import { todayDhaka } from '@/lib/format';
import { ActionForm } from '@/components/ActionForm';
import { Delete } from '@/components/Delete';
import { deleteMove, saveMaterial, saveMove } from '@/app/actions';

export const generateMetadata = async () => ({ title: (await ui()).tr('Raw materials') });
type Material = { id: number; name: string; unit: string; category: string; low_level: number | null; bought: number; stock: number; minus: number };
const KINDS = { used: 'Used', lost: 'Lost or spoiled', added: 'Added without a purchase', counted: 'Stock counted: this is what is left' } as const;
export default async function Materials() {
  const { tr, qty, day } = await ui();
  const office = (await requireUser('materials')).role !== 'employee';
  const [{ materials, rows, rounds }, options] = await Promise.all([get<{ materials: Material[]; rounds: { id: number; name: string }[]; rows: { id: number; date: string; kind: keyof typeof KINDS; qty: number; note: string | null; name: string; unit: string; round: string | null }[] }>('materials'), getFormData()]);
  return (
    <div className="stack"><div className="head"><div><h1>{tr('Raw materials')}</h1><p>{tr('Purchases with a quantity add to stock by themselves. Record what is used each day.')}</p></div><div className="row"><Popup label={tr('Record material')} icon={<Plus size={18} aria-hidden />}><ActionForm action={saveMove} submit={tr('Save')}><div className="fields">
        <label className="wide">{tr('Material')}<select name="material_id">{materials.map((m) => <option key={m.id} value={m.id}>{tr(m.name)} ({tr(m.unit)})</option>)}</select></label>
        <label className="wide">{tr('What happened')}<select name="kind">{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label>
        <label>{tr('Quantity')}<input name="qty" required inputMode="decimal" /></label><label>{tr('Date')}<input type="date" name="date" required defaultValue={todayDhaka()} /></label>
        <label className="wide">{tr('Round')}<select name="round_id" defaultValue={rounds[0]?.id ?? ''}><option value="">{tr('No round')}</option>{rounds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label className="wide">{tr('Note')}<input name="note" /></label></div></ActionForm></Popup>{office && <Popup label={tr('Edit materials')} look="btn quiet" wide>
          {materials.map((m) => <ActionForm key={m.id} action={saveMaterial} submit={tr('Save')} quiet keep stay className="row editrow"><input type="hidden" name="id" value={m.id} /><label>{tr('Name')}<input name="name" required defaultValue={m.name} style={{ width: 200 }} /></label><label>{tr('Warn when stock is below')} ({tr(m.unit)})<input name="low_level" inputMode="decimal" defaultValue={m.low_level ?? ''} style={{ width: 200 }} /></label></ActionForm>)}
          <h3 style={{ margin: '20px 0 8px' }}>{tr('Add a material')}</h3><ActionForm action={saveMaterial} submit={tr('Add material')} stay><div className="fields many"><label>{tr('Name')}<input name="name" required /></label><label>{tr('Unit')}<input name="unit" required maxLength={20} /></label><label>{tr('Purchase category')}<select name="category">{options.categories.filter((c) => c.kind === 'out').map((c) => <option key={c.id} value={c.id}>{tr(c.name)}</option>)}</select></label><label>{tr('Low stock level')}<input name="low_level" inputMode="decimal" /></label></div></ActionForm></Popup>}</div></div>
      <div className="stack">
        <section className="sheet scroll"><h2>{tr('Stock now')}</h2><table><thead><tr><th>{tr('Material')}</th><th className="num">{tr('Bought in total')}</th><th className="num">{tr('Used this season')}</th><th className="num">{tr('In stock')}</th></tr></thead><tbody>{materials.map((m) => { const low = m.stock < 0 || (m.low_level != null && m.stock <= m.low_level); return <tr key={m.id}><td>{tr(m.name)}<span className="sub">{tr(m.unit)}</span></td><td className="num">{qty(m.bought)}</td><td className="num">{qty(m.minus)}</td><td className={`num strong ${low ? 'low' : ''}`}>{qty(m.stock)}{low && <span className="sub low">{m.stock < 0 ? tr('Check the records') : tr('Low stock')}</span>}</td></tr>; })}</tbody></table></section>
        <section className="sheet scroll"><h2>{tr('All records')}</h2><table><thead><tr><th>{tr('Date')}</th><th>{tr('Material')}</th><th className="num">{tr('Quantity')}</th>{office && <th />}</tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{day(r.date)}</td><td>{tr(r.name)}: {tr(KINDS[r.kind])}<span className="sub">{[r.round, r.note].filter(Boolean).join(', ')}</span></td><td className="num">{r.kind === 'added' ? '+' : '−'}{qty(r.qty)} {tr(r.unit)}</td>{office && <td className="num"><Delete action={deleteMove} id={r.id} what={tr('this record')} /></td>}</tr>)}{!rows.length && <tr><td colSpan={4} className="empty">{tr('Nothing recorded yet. Start by counting the stock you have now.')}</td></tr>}</tbody></table></section>
      </div>
    </div>
  );
}
