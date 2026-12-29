import bn from './bn.json';
import { PARTY_TYPES, type PartyType } from './constants';

export type Lang = 'en' | 'bn';
export type Theme = 'light' | 'dark' | '';
export const LANG_COOKIE = 'bh_lang';
/** The strip around the page on a phone. It follows the chosen look, not the look of the phone. */
export const BAR_COLOR = { light: '#003153', dark: '#0a0a0b' };
export const THEME_COOKIE = 'bh_theme';

const WORDS = bn as Record<string, string>;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYS_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

/** Words, numbers and dates in the chosen language. English text is the key; Bangla is in bn.json. */
export function makeUi(lang: Lang) {
  const b = lang === 'bn';
  const digits = (s: string | number) => (b ? String(s).replace(/\d/g, (c) => String.fromCharCode(0x09e6 + Number(c))) : String(s));
  const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
  const nf3 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 });
  const num = (n: number | null | undefined) => (n == null ? '' : digits(nf.format(n)));
  const tr = (key: string, vars?: Record<string, string | number>) => {
    let s = (b && WORDS[key]) || key;
    for (const k in vars) s = s.replaceAll(`{${k}}`, String(vars[k]));
    return s;
  };
  return {
    lang, tr, num, digits,
    qty: (n: number | null | undefined) => (n == null ? '' : digits(nf3.format(n))),
    tk: (n: number | null | undefined) => (n == null ? '' : (n < 0 ? '−৳' : '৳') + num(Math.abs(n))),
    day(d: string | null | undefined, weekday = false) {
      if (!d) return '';
      const [y, m, dd] = d.split('-').map(Number);
      const base = `${digits(dd)} ${(b ? MONTHS_BN : MONTHS)[m - 1]} ${digits(y)}`;
      return weekday ? `${(b ? DAYS_BN : DAYS)[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()]}, ${base}` : base;
    },
    /** 14:05 becomes 2:05 PM. */
    time(at: string | null | undefined) {
      const m = at?.match(/[ T](\d\d):(\d\d)/);
      if (!m) return '';
      const h = Number(m[1]);
      return `${digits(h % 12 || 12)}:${digits(m[2])} ${tr(h < 12 ? 'AM' : 'PM')}`;
    },
    /** A due from before the app has no challan number. */
    challan: (no: string) => (no.startsWith('OLD-') ? tr('Previous due') : `${tr('Challan')} ${no}`),
    monthName: (ym: string) => `${(b ? MONTHS_BN : MONTHS)[Number(ym.slice(5, 7)) - 1]} ${digits(ym.slice(0, 4))}`,
    partyLabel: (p: { name: string; type: string }) => `${p.name} (${tr(PARTY_TYPES[p.type as PartyType] ?? p.type)})`,
  };
}
export type Ui = ReturnType<typeof makeUi>;
