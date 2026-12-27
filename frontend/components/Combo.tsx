'use client';
import { useId, useState, type KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';

export type Choice = { value: string; hint?: string | null };
/** A box to type in, with a list that narrows down while typing. A new name can be typed too. */
export function Combo({ options, name, value, defaultValue = '', onChange, required, placeholder, maxLength, label }: { options: Choice[]; name?: string; value?: string; defaultValue?: string; onChange?: (v: string) => void; required?: boolean; placeholder?: string; maxLength?: number; label?: string }) {
  const id = useId();
  const [own, setOwn] = useState(defaultValue), [open, setOpen] = useState(false), [at, setAt] = useState(-1);
  const text = value ?? own, q = text.trim().toLowerCase();
  const whole = options.some((o) => o.value === text);
  const shown = (q && !whole ? options.filter((o) => `${o.value} ${o.hint ?? ''}`.toLowerCase().includes(q)) : options).slice(0, 60);
  const set = (v: string) => { setOwn(v); onChange?.(v); };
  const pick = (o: Choice) => { set(o.value); setOpen(false); setAt(-1); };
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setAt((i) => { const n = shown.length; return n ? (i + (e.key === 'ArrowDown' ? 1 : n - (i < 0 ? 0 : 1))) % n : -1; }); }
    else if (e.key === 'Enter' && open && at >= 0 && shown[at]) { e.preventDefault(); pick(shown[at]); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
  };
  return (
    <span className="combo">
      <input name={name} value={text} required={required} placeholder={placeholder} maxLength={maxLength} aria-label={label} autoComplete="off" role="combobox" aria-expanded={open && shown.length > 0} aria-controls={id} aria-activedescendant={open && at >= 0 ? `${id}${at}` : undefined}
        onChange={(e) => { set(e.target.value); setOpen(true); setAt(-1); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => { setOpen(false); setAt(-1); }} onKeyDown={key} />
      <ChevronDown size={18} aria-hidden />
      {open && shown.length > 0 && <span className="combo-list" role="listbox" id={id} onMouseDown={(e) => e.preventDefault()}>{shown.map((o, i) => <span key={`${o.value}${i}`} id={`${id}${i}`} role="option" aria-selected={o.value === text} className={i === at ? 'at' : ''} ref={i === at ? (el) => { el?.scrollIntoView({ block: 'nearest' }); } : undefined} onClick={(e) => { e.preventDefault(); pick(o); }}>{o.value}{o.hint && <small>{o.hint}</small>}</span>)}</span>}
    </span>
  );
}
