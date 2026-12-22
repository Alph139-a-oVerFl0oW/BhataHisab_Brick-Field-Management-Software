'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';

export function DayChart({ data }: { data: { date: string; spent: number }[] }) {
  const { tr, day, tk, digits } = useUi();
  const [on, setOn] = useState<number | null>(null);
  const W = 480, H = 190, base = 160, top = 18, step = W / data.length, max = Math.max(1, ...data.map((d) => d.spent));
  const peak = data.findIndex((d) => d.spent === max), bw = Math.min(24, step - 10);
  return (
    <div className="vchart" onMouseLeave={() => setOn(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr('Money spent each day from {a} to {b}', { a: day(data[0].date), b: day(data[data.length - 1].date) })}>
        {data.map((d, i) => {
          const h = Math.max(d.spent ? 2 : 0, ((base - top) * d.spent) / max), x = i * step + (step - bw) / 2, r = Math.min(4, h / 2);
          return (
            <g key={d.date}>
              <path d={`M${x} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`} fill="var(--bar)" opacity={on == null || on === i ? 1 : 0.45} />
              {i === peak && on == null && d.spent > 0 && <text x={i * step + step / 2} y={base - h - 5} textAnchor={i > data.length - 3 ? 'end' : i < 2 ? 'start' : 'middle'} fontSize="13" fill="var(--ink)">{tk(d.spent)}</text>}
              <text x={i * step + step / 2} y={base + 18} textAnchor="middle" fontSize="13" fill="var(--ink-2)">{digits(Number(d.date.slice(8)))}</text>
              <rect x={i * step} y={0} width={step} height={H} fill="transparent" tabIndex={0} aria-label={`${day(d.date)}: ${tk(d.spent)}`} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} />
            </g>
          );
        })}
        <line x1="0" x2={W} y1={base} y2={base} stroke="var(--field)" />
      </svg>
      {on != null && <div className="tip" style={{ left: `clamp(80px, ${((on + 0.5) / data.length) * 100}%, calc(100% - 80px))` }}>{day(data[on].date)}: {tk(data[on].spent)}</div>}
    </div>
  );
}
