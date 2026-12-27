import { isDate } from './format';

export type Search = Promise<Record<string, string | string[] | undefined>>;
/** Reads one word from the address. */
export const word = (v: string | string[] | undefined) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : undefined);
export const date = (v: string | string[] | undefined) => (isDate(v) ? v : undefined);
export const number = (v: string | string[] | undefined) => (typeof v === 'string' && /^\d{1,10}$/.test(v) ? v : undefined);
export const link = (path: string, q: Record<string, string | number | undefined | null>) => {
  const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, String(v)])).toString();
  return s ? `${path}?${s}` : path;
};
