import { ui } from '@/lib/ui';
import { call, type Entry } from '@/lib/api';
import ExcelJS from 'exceljs';
import { PARTY_TYPES, STAGES, type PartyType, type Stage } from '@/lib/constants';
import { isDate } from '@/lib/format';

export const maxDuration = 60;
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams, from = sp.get('from'), to = sp.get('to');
  if (!isDate(from) || !isDate(to)) return new Response('Choose the dates.', { status: 400 });
  const { status, data } = await call(`export?from=${from}&to=${to}`);
  if (status === 401 || status === 403) return new Response('Sign in first.', { status: 401 });
  if (status >= 400) return new Response('The backend has a problem. Try again.', { status: 502 });
  return book(from, to, data as Data);
}

type Data = {
  entries: Entry[]; opening: number; sales: { no: string; date: string; customer: string; area: string | null; phone: string | null; items: string; total: number; paid: number }[];
  bills: { date: string; party: string | null; cname: string; description: string; qty: number | null; unit: string | null; rate: number | null; amount: number; transport: number | null }[];
  production: { date: string; stage: string; brick_type: string | null; qty: number; party: string | null; note: string | null }[];
  parties: { name: string; type: string; place: string | null; phone: string | null; bal: number }[];
};
async function book(from: string, to: string, data: Data) {
  const { tr } = await ui();
  const wb = new ExcelJS.Workbook();
  const D = (s: string) => new Date(s + 'T00:00:00Z');
  const sheet = (name: string, cols: [string, number, string?][], rows: unknown[][]) => {
    const ws = wb.addWorksheet(tr(name), { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = cols.map(([header, width, numFmt]) => ({ header: tr(header), width, style: numFmt ? { numFmt } : {} }));
    ws.getRow(1).font = { bold: true };
    ws.addRows(rows);
  };
  const dt = 'dd mmm yyyy', n = '#,##0.##';
  const { entries, opening, sales, bills, production: prod, parties } = data;
  let bal = opening;
  const cash = entries.filter((e) => e.account === 'cash');
  sheet('Daily totals', [['Date', 14, dt], ['Opening', 14, n], ['Received', 14, n], ['Spent', 14, n], ['Closing', 14, n]], [...new Set(cash.map((e) => e.date))].map((d) => {
    const s = (k: string) => cash.filter((e) => e.date === d && e.kind === k).reduce((a, e) => a + e.amount, 0), o = bal, i = s('in'), x = s('out');
    bal = o + i - x;
    return [D(d), o, i, x, bal];
  }));
  const eCols: [string, number, string?][] = [['Date', 14, dt], ['Received', 14, n], ['Spent', 14, n], ['Particulars', 44], ['Category', 26], ['Person', 26], ['Payment type', 14], ['Quantity', 11, n], ['Unit', 8], ['Challan', 10], ['Note', 40]];
  const eRow = (e: Entry) => [D(e.date), e.kind === 'in' ? e.amount : null, e.kind === 'out' ? e.amount : null, e.particulars, tr(e.category_name), e.party_name, e.pay_type, e.qty, e.unit, e.sale_no, e.note];
  sheet('Cash book', eCols, cash.map(eRow));
  sheet('Outside cash book', eCols, entries.filter((e) => e.account === 'direct').map(eRow));
  sheet('Sales', [['Challan', 10], ['Date', 14, dt], ['Customer', 26], ['Phone', 16], ['Area', 18], ['Bricks', 40], ['Total', 14, n], ['Received', 14, n], ['Due', 14, n]], sales.map((s) => [s.no, D(s.date), s.customer, s.phone, s.area, s.items, s.total, s.paid, s.total - s.paid]));
  sheet('Bills and purchases', [['Date', 14, dt], ['Person', 28], ['Category', 24], ['Details', 34], ['Quantity', 12, '#,##0.###'], ['Unit', 8], ['Rate', 12, n], ['Amount', 14, n], ['Vehicle rent', 14, n]], bills.map((b) => [D(b.date), b.party, tr(b.cname), b.description, b.qty, b.unit, b.rate, b.amount, b.transport]));
  sheet('Production', [['Date', 14, dt], ['Work', 30], ['Brick type', 14], ['Bricks', 14, n], ['Team', 24], ['Note', 40]], prod.map((p) => [D(p.date), tr(STAGES[p.stage as Stage]), p.brick_type, p.qty, p.party, p.note]));
  sheet('People (balance today)', [['Name', 30], ['Work', 24], ['Place', 18], ['Phone', 16], ['You owe', 14, n], ['Paid ahead or owes you', 22, n]], parties.map((p) => [p.name, tr(PARTY_TYPES[p.type as PartyType]), p.place, p.phone, p.bal > 0 ? p.bal : null, p.bal < 0 ? -p.bal : null]));
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="BhataHishab ${from} to ${to}.xlsx"`, 'Cache-Control': 'no-store' } });
}
