import ExcelJS from 'exceljs';
import type { Ui } from './ui-core';
import { classify } from './classify';
import type { Kind, PartyType, Stage } from './constants';

type P = { name: string; type: PartyType; place?: string } | null;
export type ImEntry = {
  date: string; kind: Kind; account: 'cash' | 'direct'; category: string; party: P; particulars: string; amount: number;
  payType: string | null; qty: number | null; unit: string | null; saleNo: string | null; source: string; note: string | null;
};
export type ImBill = {
  date: string; category: string; party: P; description: string; qty: number | null; unit: string | null; rate: number | null;
  amount: number; transport: number | null; market: string | null; source: string;
};
export type ImProduction = { date: string; stage: Stage; qty: number; note: string; source: string };
export type ImHeadcount = { date: string; team: string; headcount: number; source: string };
export type ImportResult = {
  entries: ImEntry[]; bills: ImBill[]; production: ImProduction[]; headcounts: ImHeadcount[];
  sales: { no: string; customer: string; date: string; total: number }[];
  issues: { where: string; text: string }[];
  summary: { sheets: number; from: string; to: string; received: number; spent: number; closing: number; ownerCash: number; direct: number };
};

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

type Cell = { ref: string; col: number; v: string | number | Date };

function cellsOf(ws: ExcelJS.Worksheet): Cell[][] {
  const rows: Cell[][] = [];
  ws.eachRow((row) => {
    const out: Cell[] = [];
    row.eachCell((c) => {
      if (c.isMerged && c.master !== c) return;
      let v: unknown = c.value;
      if (v && typeof v === 'object' && !(v instanceof Date)) {
        const o = v as { richText?: { text: string }[]; formula?: string; sharedFormula?: string; result?: unknown; text?: string };
        if (o.richText) v = o.richText.map((r) => r.text).join('');
        else if (o.formula || o.sharedFormula) v = 'FORMULA';
        else v = o.text ?? null;
      }
      if (v == null || v === '') return;
      out.push({ ref: c.address, col: Number(c.col), v: v as Cell['v'] });
    });
    if (out.length) rows.push(out);
  });
  return rows;
}

/** Excel read "10/09/2026" (10 September) as 9 October. Pick the reading that falls in the month named on the sheet. */
function readDate(v: Cell['v'], month: number | null): string | null {
  if (v instanceof Date) {
    const y = v.getUTCFullYear(), a = v.getUTCMonth() + 1, b = v.getUTCDate();
    if (b <= 12 && (month == null || b === month || a !== month)) return iso(y, b, a);
    return iso(y, a, b);
  }
  const m = typeof v === 'string' && v.match(/^\D?(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? iso(+m[3], +m[2], +m[1]) : null;
}

export async function parseWorkbook(data: ArrayBuffer, { tr, num, day }: Ui): Promise<ImportResult> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data);
  const issues: ImportResult['issues'] = [];
  const bills: ImBill[] = [], production: ImProduction[] = [], headcounts: ImHeadcount[] = [];
  const direct: ImEntry[] = [];
  type Day = { sheet: string; date: string; opening: number | null; entries: ImEntry[]; typedOut: number | null };
  const days: Day[] = [];
  let month: number | null = null;
  let hasLabourAdvances = false;

  const directEntry = (date: string, category: string, party: P, particulars: string, amount: number, source: string): ImEntry => ({
    date, kind: 'out', account: 'direct', category, party, particulars, amount, payType: 'advance', qty: null, unit: null, saleNo: null, source,
    note: 'Paid outside the daily cash book. The old khata gives no exact date.',
  });

  for (const ws of wb.worksheets) {
    const rows = cellsOf(ws);
    const src = `excel:${ws.name}`;
    const allText = rows.flat().filter((c) => typeof c.v === 'string').map((c) => String(c.v));
    const joined = allText.join('\n');

    // --- Season summary sheet: contract advances and production notes
    if (/Advanced Payment For Majee/i.test(joined)) {
      hasLabourAdvances = true;
      const start = seasonStart(joined) ?? '2026-09-10';
      for (const r of rows) {
        for (let i = 0; i < r.length; i++) {
          if (typeof r[i].v !== 'number' || typeof r[i + 1]?.v !== 'string') continue;
          const name = String(r[i + 1].v).trim();
          if (r[i].col === 1 && typeof r[i + 2]?.v === 'number') {
            const g = classify('out', /majee|unload|fire/i.test(name) ? name : `${name} majee`);
            const place = name.match(/-\s*(\w+)$/)?.[1] ?? (/netrokona/i.test(name) ? 'Netrokona' : undefined);
            direct.push(directEntry(start, g.category, g.party ? { ...g.party, place } : null, `Season advance: ${name}`, r[i + 2].v as number, src));
            i += 2;
          } else if (r[i].col > 1 && typeof r[i + 2]?.v === 'string' && typeof r[i + 3]?.v === 'number') {
            direct.push(directEntry(start, 'mud', { name, type: 'mud', place: String(r[i + 2].v).trim() }, `Mud advance: ${name}`, r[i + 3].v as number, src));
            i += 3;
          }
        }
      }
      const end = periodEnd(joined) ?? '2026-11-30';
      const made = joined.match(/So Far (\d+) Pcs/i), ruined = joined.match(/Approximately (\d+)[^\n]*Ruined/i);
      if (made) production.push({ date: end, stage: 'made', qty: +made[1], note: 'Produced so far, from the season summary', source: src });
      if (ruined) production.push({ date: end, stage: 'raw_damaged', qty: +ruined[1], note: '4 days of rain (approximate figure)', source: src });
      continue;
    }

    // --- Coal purchases
    if (/Purchase of Coal/i.test(joined)) {
      for (const r of rows) {
        if (typeof r[0].v !== 'number' || r.length < 6) continue;
        const date = readDate(r[1].v, null);
        if (!date) continue;
        const rate = r[3].v as number, amount = r[4].v as number;
        const typed = Number(String(r[2].v).replace(/O/gi, '0'));
        const ton = Math.round((amount / rate) * 1000) / 1000;
        if (Math.abs(ton - typed) > 0.001) issues.push({ where: `${ws.name}, row ${r[0].v}`, text: tr('Coal is typed as {typed} ton, but {amount} at {rate} is {ton} ton. {ton} ton is used.', { typed: num(typed), amount: num(amount), rate: num(rate), ton: num(ton) }) });
        const market = String(r[6]?.v ?? '').trim();
        bills.push({
          date, category: 'coal', party: market ? { name: market, type: 'supplier' } : null, description: 'Coal', qty: ton, unit: 'ton', rate, amount,
          transport: (r[5].v as number) || null, market, source: src,
        });
      }
      continue;
    }

    // --- Daily cash sheets
    const mh = joined.match(/Month Of (\w+) (\d{4})/i);
    if (mh) month = MONTHS.indexOf(mh[1].toLowerCase()) + 1 || month;
    const lines: { left: boolean; date: string; text: string; amount: number | null; ref: string }[] = [];
    const typed: { left: boolean; v: number }[] = [];
    for (const r of rows) {
      for (let i = 0; i < r.length; i++) {
        const c = r[i];
        const d = typeof c.v === 'number' && r[i + 1] ? readDate(r[i + 1].v, month) : null;
        if (d && r[i + 2]) {
          const a = r[i + 3]?.v;
          lines.push({ left: c.col === 1, date: d, text: String(r[i + 2].v).trim(), amount: typeof a === 'number' ? a : null, ref: r[i + 2].ref });
          i += typeof a === 'number' ? 3 : 2;
        } else if (String(c.v).trim() === 'Total' && typeof r[i + 1]?.v === 'number') {
          typed.push({ left: c.col <= 4, v: r[i + 1].v as number });
          i++;
        } else if (/^Babajan Dan/i.test(String(c.v)) && typeof r[i + 1]?.v === 'number') {
          lines.push({ left: false, date: '', text: String(c.v).trim(), amount: r[i + 1].v as number, ref: c.ref });
          i++;
        }
      }
    }
    if (!lines.length) continue;
    const counts = new Map<string, number>();
    lines.forEach((l) => l.date && counts.set(l.date, (counts.get(l.date) ?? 0) + 1));
    const date = [...counts].sort((a, b) => b[1] - a[1])[0][0];
    for (const l of lines) {
      if (l.date && l.date !== date) issues.push({ where: `${ws.name}, ${l.ref}`, text: tr('“{text}” is dated {a} on the sheet of {b}. {b} is used.', { text: l.text, a: day(l.date), b: day(date) }) });
    }

    const typedOut = typed.find((x) => !x.left)?.v ?? null;
    let opening: number | null = null, prevText = '';
    const entries: ImEntry[] = [];
    for (const l of lines) {
      if (l.left && /^former currency/i.test(l.text)) { opening = l.amount; continue; }
      const kind: Kind = l.left ? 'in' : 'out';
      const text = /^['"]+$/.test(l.text) ? prevText : l.text;
      prevText = text;
      let amount = l.amount, note: string | null = null;
      if (amount == null) {
        const rest = lines.filter((x) => !x.left && x !== l).reduce((s, x) => s + (x.amount ?? 0), 0);
        amount = typedOut != null ? typedOut - rest : 0;
        note = tr('Amount was blank in Excel. {n} was worked out from the day total.', { n: num(amount) });
        issues.push({ where: `${ws.name}, ${l.ref}`, text: tr('“{text}” has no amount. {n} is worked out from the day total of {t}.', { text, n: num(amount), t: num(typedOut ?? 0) }) });
        if (amount <= 0) continue;
      }
      const g = classify(kind, text, amount);
      const no = kind === 'in' && g.category === 'sale' ? text.match(/(\d{2,})/)?.[1] ?? null : null;
      entries.push({
        date, kind, account: 'cash', category: g.category, party: g.party ?? null, particulars: text, amount,
        payType: g.payType ?? null, qty: g.qty ?? null, unit: g.qty ? g.unit ?? null : null, saleNo: no, source: src, note,
      });
    }
    days.push({ sheet: ws.name, date, opening, entries, typedOut });

    // Weekly headcount and production block
    if (/Total Labour For Majee/i.test(joined)) {
      for (const r of rows) {
        const text = r.map((c) => String(c.v)).join(' | ');
        const person = text.match(/(\d+)\s*Person/i);
        if (person) {
          const label = String(r.find((c) => typeof c.v === 'string')!.v).trim();
          headcounts.push({ date, team: label.replace(/^Total /i, ''), headcount: +person[1], source: src });
        }
      }
      const stageOf: [RegExp, Stage][] = [[/Weekly Production/i, 'made'], [/Weekly Load/i, 'loaded'], [/Weekly Unload/i, 'unloaded'], [/Burning Complete/i, 'burned']];
      const flat = rows.flat();
      for (const [re, stage] of stageOf) {
        const at = flat.findIndex((c) => re.test(String(c.v)));
        const col = flat[at]?.col;
        const pcs = flat.slice(at + 1).find((c) => c.col === col && /^\d+ Pcs/i.test(String(c.v)));
        if (at >= 0 && pcs) production.push({ date, stage, qty: parseInt(String(pcs.v), 10), note: 'Weekly figure from the old khata', source: src });
      }
    }
    // Season totals: the coal advance is not listed anywhere else
    if (/Total Amount Details/i.test(joined)) {
      for (const r of rows) {
        const label = r.find((c) => typeof c.v === 'string')?.v;
        const amount = r[r.length - 1].v;
        if (typeof amount === 'number' && /^Coal Advance/i.test(String(label)))
          direct.push(directEntry(date, 'coal', { name: 'Coal advance (supplier not named)', type: 'supplier' }, 'Coal advance', amount, src));
      }
    }
  }
  if (!days.length) throw new Error('No daily cash sheets were found in this file.');
  if (!hasLabourAdvances) issues.push({ where: 'Workbook', text: tr('No season advance list for the majees was found.') });

  // --- Check that each day’s opening money equals the previous day’s closing money
  days.sort((a, b) => a.date.localeCompare(b.date));
  let closing = 0;
  days.forEach((d, i) => {
    if (i === 0) closing = 0;
    const open = d.opening ?? 0;
    const diff = Math.round((open - closing) * 100) / 100;
    if (diff !== 0) {
      const prev = days[i - 1] ?? d;
      issues.push({
        where: `${prev.sheet}, ${d.sheet}`,
        text: tr('Items on {a} leave {x} in hand, but {b} starts with {y}. “{kind}” of {z} is added on {a}.', { a: day(prev.date), b: day(d.date), x: num(closing), y: num(open), kind: tr(diff > 0 ? 'Cash difference (extra)' : 'Cash difference (short)'), z: num(Math.abs(diff)) }),
      });
      prev.entries.push({
        date: prev.date, kind: diff > 0 ? 'in' : 'out', account: 'cash', category: diff > 0 ? 'adjust_in' : 'adjust_out', party: null,
        particulars: 'Difference between the items in the old khata and the money carried forward', amount: Math.abs(diff), payType: null, qty: null, unit: null, saleNo: null,
        source: `excel:${prev.sheet}`, note: 'Added by the import so the closing balance matches the khata.',
      });
    }
    closing = open + d.entries.filter((e) => !e.category.startsWith('adjust')).reduce((s, e) => s + (e.kind === 'in' ? e.amount : -e.amount), 0);
  });

  const cash = days.flatMap((d) => d.entries);
  // Coal lines in the cash book that show ton × rate and are not on the coal sheet
  for (const e of cash) {
    const rate = e.particulars.match(/[x*]\s*(\d{5})\b/i);
    if (e.category === 'coal' && rate && e.qty && !bills.some((b) => b.amount === e.amount))
      bills.push({ date: e.date, category: 'coal', party: null, description: 'Coal', qty: e.qty, unit: 'ton', rate: +rate[1], amount: e.amount, transport: null, market: null, source: e.source });
  }
  // Link coal payments to the purchase of the same amount, so the supplier balance is right
  for (const b of bills) {
    const pay = cash.find((e) => e.category === 'coal' && e.amount === b.amount && !e.party);
    if (pay) {
      pay.party = b.party ?? { name: 'Coal supplier (not named)', type: 'supplier' };
      pay.payType = 'bill';
      b.party ??= pay.party;
    }
  }

  const sales = new Map<string, ImportResult['sales'][number]>();
  for (const e of cash) {
    if (!e.saleNo) continue;
    const s = sales.get(e.saleNo) ?? { no: e.saleNo, customer: e.party?.name ?? 'Customer', date: e.date, total: 0 };
    s.total += e.amount;
    sales.set(e.saleNo, s);
  }

  const sum = (f: (e: ImEntry) => boolean, list = cash) => list.filter(f).reduce((s, e) => s + e.amount, 0);
  const received = sum((e) => e.kind === 'in'), spent = sum((e) => e.kind === 'out');
  return {
    entries: [...direct, ...cash], bills, production, headcounts, sales: [...sales.values()], issues,
    summary: {
      sheets: wb.worksheets.length, from: days[0].date, to: days[days.length - 1].date, received, spent, closing: received - spent,
      ownerCash: sum((e) => e.category === 'owner'), direct: sum(() => true, direct),
    },
  };
}

function seasonStart(t: string) {
  const m = t.match(/From (\w+) (\d{1,2})\s*,\s*(\d{4})/i);
  const mo = m ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : 0;
  return m && mo ? iso(+m[3], mo, +m[2]) : null;
}
function periodEnd(t: string) {
  const m = t.match(/To (\w+) (\d{1,2})\s*,\s*(\d{4})/i);
  const mo = m ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : 0;
  return m && mo ? iso(+m[3], mo, +m[2]) : null;
}
