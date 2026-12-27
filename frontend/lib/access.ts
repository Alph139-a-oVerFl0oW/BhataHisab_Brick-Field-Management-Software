import type { Role } from './constants';

/** Pages the CEO can give to each person, in menu groups. Keep in step with config/brickfield.php in the backend. */
export const PAGE_GROUPS = [
  ['Money', [['cash', 'Cash & payment khata'], ['sales', 'Challans'], ['dues', 'Dues, advance deposits, payables & receivables'], ['payroll', 'Payroll'], ['loans', 'Loans'], ['advances', 'Season advances'], ['profit', 'Profit & loss']]],
  ['Field work', [['deliveries', 'Deliveries'], ['production', 'Load, unload, stock & production'], ['rounds', 'Kiln rounds'], ['materials', 'Raw materials'], ['labour', 'Labour & salary']]],
  ['People and reports', [['people', 'Customers, ledger, people & phone numbers'], ['purchases', 'Coal & purchases'], ['areas', 'Sales by area'], ['reports', 'Reports'], ['activity', 'Activity log']]],
  ['Office', [['tasks', 'Tasks'], ['documents', 'Documents'], ['goods', 'Goods stock'], ['vehicles', 'Vehicle accounts & fares']]],
] as const;
export type Page = (typeof PAGE_GROUPS)[number][1][number][0];
export const PAGES = PAGE_GROUPS.flatMap(([, p]) => p.map(([k]) => k as Page));

const FIELD: Page[] = ['deliveries', 'production', 'rounds', 'materials', 'labour', 'tasks'];
export const USUAL: Record<Role, Page[]> = { ceo: PAGES, accountant: PAGES, manager: PAGES.filter((p) => p !== 'profit' && p !== 'advances' && p !== 'payroll'), employee: FIELD };
