'use client';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { useUi } from './UiProvider';
import { latinDigits } from '@/lib/format';
import { PARTY_TYPES, type PartyType } from '@/lib/constants';

export type Person = { id: number; label: string; name: string; type: PartyType; place: string | null; phone: string | null };
const plain = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const phone = (s: string | null) => latinDigits(s ?? '').replace(/\D/g, '').replace(/^88/, '');
/** The same name, or the same full phone number. */
export const same = (text: string, p: { name: string; phone: string | null }) => plain(text) !== '' && (plain(p.name) === plain(text) || (phone(text).length >= 10 && phone(p.phone) === phone(text)));

/** An ordinary box to write a name in. The app looks by itself whether the person is already in the khata,
 *  so the money goes to the right ledger. "value" is the person’s label when they are known, otherwise the text. */
export function NameBox({ title, note, className, people, first, value, onChange, required, quiet, as }: { title: string; note?: string; className?: string; people: Person[]; first?: PartyType[]; value: string; onChange: (v: string) => void; required?: boolean; quiet?: boolean; /** What a new person is added as, so a customer never lands in a sardar’s ledger of the same name. */ as?: PartyType | null }) {
  const { tr, partyLabel } = useUi();
  const known = people.find((p) => p.label === value), text = known?.name ?? value;
  const find = (t: string) => { const all = people.filter((p) => same(t, p)), best = all.filter((p) => first?.includes(p.type)); return best.length ? best : all; };
  const many = known ? [] : find(value);
  const write = (t: string) => { const hit = find(t); onChange(hit.length === 1 && t === t.trimEnd() ? hit[0].label : t); };
  return (
    <div className={className}>
      <label><span className="labelrow"><span>{title}{note && <>{' '}<span className="hint">{note}</span></>}</span>{known ? <span className="found"><Check size={15} aria-hidden />{tr('In your khata')}</span> : !quiet && text.trim() && many.length === 0 && <span className="hint">{tr('New name')}</span>}</span>
        <input value={text} required={required} maxLength={120} autoComplete="off" onChange={(e) => write(e.target.value)} onBlur={() => { if (!known && many.length === 1) onChange(many[0].label); }} /></label>
      <input type="hidden" name="party" value={known || !as || !value.trim() || many.length ? value : partyLabel({ name: value.trim(), type: as })} />
      {many.length > 1 && <div className="which"><span>{tr('Which one?')}</span>{many.slice(0, 6).map((p) => <button type="button" key={p.id} className="link plain" onClick={() => onChange(p.label)}>{[p.name, tr(PARTY_TYPES[p.type]), p.place ?? p.phone].filter(Boolean).join(', ')}</button>)}</div>}
    </div>
  );
}
/** The same box for forms that do not need to follow what is written. */
export function NameField(p: Omit<Parameters<typeof NameBox>[0], 'value' | 'onChange'> & { start?: string }) {
  const { start = '', ...rest } = p, [v, setV] = useState(start);
  return <NameBox {...rest} value={v} onChange={setV} />;
}
