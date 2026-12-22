export type Kind = 'in' | 'out';
export type Role = 'ceo' | 'manager' | 'accountant' | 'employee';
/** Everyone who works with money. Employees only record field work. */
export const OFFICE: Role[] = ['ceo', 'manager', 'accountant'];
/** Who sees owner money and profit. */
export const PROFIT: Role[] = ['ceo', 'accountant'];

export const PARTY_TYPES = {
  majee: 'Majee',
  load: 'Load sardar',
  unload: 'Unload sardar',
  fire: 'Fire mistree',
  mud: 'Mud supplier',
  supplier: 'Coal & goods supplier',
  land: 'Land owner',
  staff: 'Staff',
  labour: 'Labour & mistree',
  customer: 'Customer',
  owner: 'Owner / partner',
  lender: 'Lender',
  other: 'Other',
} as const;
export type PartyType = keyof typeof PARTY_TYPES;

export const PAY_TYPES = {
  advance: 'Advance',
  khoraki: 'Khoraki',
  bill: 'Bill payment',
  salary: 'Salary',
} as const;

/** The category a bill starts with, for each type of person. */
export const BILL_CATEGORY: Partial<Record<PartyType, string>> = { majee: 'majee', load: 'load', unload: 'unload', fire: 'fire', mud: 'mud', supplier: 'coal', labour: 'labour', staff: 'salary', land: 'land' };

/** Money that moves in and out but is not income or cost. */
export const NON_COST = ['loan_out', 'loan_given'];

export const STAGES = {
  made: 'Raw bricks made',
  raw_damaged: 'Raw bricks ruined (rain etc.)',
  loaded: 'Loaded into kiln',
  burned: 'Burning complete',
  unloaded: 'Unloaded from kiln',
  ready_damaged: 'Finished bricks broken',
} as const;
export type Stage = keyof typeof STAGES;

