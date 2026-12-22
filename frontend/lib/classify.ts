import type { Kind, PartyType } from './constants';
import { latinDigits } from './format';

export type Guess = {
  category: string;
  party?: { name: string; type: PartyType };
  payType?: 'advance' | 'khoraki' | 'bill' | 'salary';
  qty?: number;
  unit?: string;
};

const has = (s: string, r: RegExp) => r.test(s);

/** Bangla words and the way the same thing is written in the old khata. Longer words come first. */
const BANGLA: [string, string][] = ([
  ['ধার শোধ', 'loan paid'], ['ধার', 'loan'], ['মালিক', 'owner'], ['বিক্রি', 'sale'], ['ট্রাক্টর ভাড়া', 'tracktor rent'], ['ট্রাক্টর', 'tracktor'], ['ড্রাইভার', 'driver'],
  ['ডিজেল', 'disel'], ['লিটার', 'ltr'], ['মবিল', 'mobil 1'], ['গ্যাস', 'gas 1'], ['কয়লা', 'coal'], ['টন', 'ton'], ['মাটি', 'mud'], ['ট্রিপ', 'trip'], ['গাড়ি', 'gharee'],
  ['লাকড়ি', 'lakree'], ['মণ', 'mon'], ['বালু', 'balu'], ['বালি', 'balu'], ['পলিথিন', 'polithin'], ['ত্রিপল', 'tripal'], ['রোল', 'roll'], ['ভেকু', 'veku'],
  ['দৈনিক লেবার', 'daily labour'], ['লেবার', 'daily labour'], ['রোজ', 'roj'], ['কাঠ মিস্ত্রি', 'timber mistree'], ['ফায়ার মিস্ত্রি', 'fire mistree'], ['মিস্ত্রি', 'mistree'], ['ফায়ার', 'fire'],
  ['মাঝি', 'majee'], ['খোরাকি', 'khorakee'], ['খোরাকী', 'khorakee'], ['অগ্রিম', 'advance'], ['দাদন', 'advance'], ['বিল', 'bill'], ['আনলোড', 'unload'], ['লোড', 'load'],
  ['খাজনা', 'khazna'], ['বেতন', 'salary'], ['বাজার', 'bazar'], ['নাস্তা', 'nasta'], ['ওষুধ', 'medicine'], ['ঔষধ', 'medicine'], ['বিকাশ', 'bkash'], ['বিদ্যুৎ', 'biddut'], ['কারেন্ট', 'biddut'],
  ['কাঠ', 'timber'], ['বাঁশ', 'bamboo'], ['টিন', 'tin'], ['পেরেক', 'tarkata'], ['কোদাল', 'kodal'], ['মেশিন', 'machine'], ['মেরামত', 'machine'], ['পার্টস', 'machine'], ['টায়ার', 'taiyer'],
  ['লাইসেন্স', 'licence'], ['ট্যাক্স', 'income tax'], ['ভ্যাট', 'vat office'], ['পরিবেশ', 'poribesh'], ['থানা', 'thana'], ['পুলিশ', 'police'], ['মিলাদ', 'milad'], ['বকশিশ', 'boksis'], ['উপহার', 'gift'],
  ['যাতায়াত', 'jatayat'], ['ভাড়া', 'rent'], ['পরিবহন', 'transport'], ['খাতা', 'khata'], ['অফিস', 'office'], ['মোবাইল', 'mobile recharge'],
  ['ইউসুফ', 'yousuf'], ['হারুন মাঝি', 'horun majee'], ['গফুর', 'gafur'], ['খোকন', 'khokon'], ['নয়ন', 'noyon'], ['তাজুল', 'tajul'], ['সাধন', 'shadon'], ['কেফা', 'kefa'],
] as [string, string][]).map(([k, v]) => [k.normalize('NFC'), v] as [string, string]).sort((x, y) => y[0].length - x[0].length);

function romanise(raw: string) {
  let t = latinDigits(raw.normalize('NFC'));
  if (/[\u0980-\u09ff]/.test(t)) for (const [k, v] of BANGLA) t = t.replace(new RegExp(`(?<![\\u0980-\\u09ff])${k}(?:র|ের|এর)?(?![\\u0980-\\u09ff])`, 'g'), ` ${v} `);
  return t;
}

const STOCK_UNIT: Record<string, [RegExp, string]> = {
  coal: [/(\d+(?:\.\d+)?)\s*ton\b/, 'ton'], firewood: [/(\d+(?:\.\d+)?)\s*mon\b/, 'mon'], polythene: [/(\d+)\s*roll\b/, 'roll'],
  mud: [/(\d+)\s*(?:trip|tip)\b/, 'trip'], sand: [/(\d+)\s*(?:trip|tip)\b/, 'trip'],
};

/** Works out the category, person and quantity from the way particulars are written in the khata, in English letters or Bangla. */
export function classify(kind: Kind, typed: string, amount?: number | null): Guess {
  const raw = romanise(typed), t = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  if (kind === 'in') return classifyIn(t, raw);
  const g = classifyOut(t, amount ?? undefined), unit = STOCK_UNIT[g.category], m = unit && !g.qty && !/unload|rent|broken|kata|carring/.test(t) && t.match(unit[0]);
  return m ? { ...g, qty: Number(m[1]), unit: unit[1] } : g;
}

function lender(t: string): Guess['party'] {
  if (has(t, /shadon/)) return { name: 'Shadon', type: 'staff' };
  if (has(t, /kefa/)) return { name: 'Kefa', type: 'lender' };
  if (has(t, /jahangir/)) return { name: 'Jahangir', type: 'lender' };
  return undefined;
}

function classifyIn(t: string, raw: string): Guess {
  if (has(t, /loan/)) return { category: 'loan_in', party: lender(t) };
  const sale = raw.trim().match(/^(?:sale|due|b\s*:?)\s*:?\s*(\d{2,})\s+(.+)$/i);
  if (sale) return { category: 'sale', party: { name: sale[2].trim(), type: 'customer' } };
  if (has(t, /trac?k?tor.*rent/)) return { category: 'tractor_income' };
  if (has(t, /sale/)) return { category: 'other_sale' };
  if (has(t, /^owner/)) {
    const m = raw.match(/\(([^)]*)\)/);
    let name = m?.[1].replace(/cumillah/i, '').trim();
    if (name && /^hoss?en$/i.test(name)) name = 'Hossen';
    return { category: 'owner', party: name ? { name, type: 'owner' } : undefined };
  }
  return { category: 'other_in' };
}

const LAND_NAMES: [RegExp, string][] = [
  [/jahangir/, 'Jahangir Alom'], [/fero[zj]/, 'Feroz'], [/hanif gazi/, 'Hanif Gazi'], [/anowar/, 'Anowar Kha'], [/billal/, 'Billal RC'],
];

function payType(t: string): Guess['payType'] {
  if (has(t, /khora[kj]/)) return 'khoraki';
  if (has(t, /advance|baina/)) return 'advance';
  if (has(t, /\bbill\b/) || has(t, /mail no \d|mail 1 no mail$/)) return 'bill';
  return undefined;
}

function firstNumberAtRate(t: string, amount: number | undefined, lo: number, hi: number) {
  if (!amount) return undefined;
  const nums = [...t.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])).filter((n) => n > 0);
  return nums.find((n) => amount / n >= lo && amount / n <= hi);
}

function classifyOut(t: string, amount?: number): Guess {
  const P = (category: string, name?: string, type?: PartyType): Guess => ({
    category, payType: payType(t), party: name ? { name, type: type! } : undefined,
  });

  if (has(t, /loan paid/)) return { category: 'loan_out', party: lender(t) };
  if (has(t, /bi?kash/)) return { category: 'bkash' };
  if (has(t, /salary/)) {
    const name = t.replace(/ salary.*| sep:.*| r$| babu| bhai/g, '').replace(/ r$/, '').trim();
    return { category: 'salary', payType: 'salary', party: name ? { name: name[0].toUpperCase() + name.slice(1), type: 'staff' } : undefined };
  }
  if (has(t, /gift|boksis|jatra|milad|hu[jz]ur|mangso|\bdan\b|sweets|^meet/)) return { category: 'gift' };

  // Land rent before people, because the same names appear in both
  if (has(t, /kha(z|j)na|khazan/)) {
    let name = LAND_NAMES.find(([r]) => r.test(t))?.[1];
    if (!name) {
      name = t.replace(/\(.*?\)/g, ' ').replace(/\d[\d,& ]*(years?)?/g, ' ')
        .replace(/\b(jomee?|jome|a?r|khazna|khajna|khazan|babod|bhai|years?)\b/g, ' ').replace(/\s+/g, ' ').trim();
      name = name.replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return { category: 'land', party: name ? { name, type: 'land' } : undefined };
  }

  if (has(t, /licence|income tax|dc office|poribesh|vat office/)) return { category: 'govt' };
  if (has(t, /thana|police|journalist/)) return { category: 'police' };

  // Fuel
  if (has(t, /dis[ei]l|diesel/)) {
    const m = t.match(/(\d+(?:\.\d+)?)\s*(?:ltr|liter|litre)/);
    return { category: 'fuel', qty: m ? Number(m[1]) : undefined, unit: m ? 'ltr' : undefined };
  }
  if (has(t, /gear oil|mobile? (?:\d|bate)|tracktor mobil|gre[ea]?ss?\b|gas \d/)) return { category: 'fuel' };

  // Kiln teams
  if (has(t, /^daily|daily .*(labour|laber|\broz\b|\broj\b)|daily labour/)) {
    const q = firstNumberAtRate(t, amount, 380, 1000);
    return { category: 'labour', qty: q, unit: q ? 'roj' : undefined };
  }
  if (has(t, /yousuf/)) return P('majee', 'Yousuf Majee', 'majee');
  if (has(t, /h[aou]r[ou]n maj/)) return P('majee', 'Horun Majee', 'majee');
  if (has(t, /g[ao]fur|nurul islam/)) return P('majee', 'Gafur Majee', 'majee');
  if (has(t, /nurul haq/)) return P('majee', 'Nurul Haq Majee', 'majee');
  if (has(t, /nuru mia/)) return P('majee', 'Nuru Mia', 'majee');
  if (has(t, /joshim maj/)) return P('majee', 'Joshim Majee', 'majee');
  if (has(t, /shajahan maj/)) return P('majee', 'Shajahan Majee', 'majee');
  if (has(t, /majee r khoroj|kurigram mail/)) return { category: 'majee' };
  if (has(t, /masud mail/)) return P('majee', 'Masud', 'majee');
  if (has(t, /khokon/)) return P('load', 'Khokon', 'load');
  if (has(t, /coal.*unload|coal/)) {
    const m = t.match(/[x*]\s*(\d{5})\b/);
    const q = m && amount ? Math.round((amount / Number(m[1])) * 1000) / 1000 : undefined;
    return { category: 'coal', qty: q, unit: q ? 'ton' : undefined };
  }
  if (has(t, /mohammad rent/)) return { category: 'coal' };
  if (has(t, /noyon|unload (bill|khora)/)) return P('unload', 'Noyon', 'unload');
  if (has(t, /lakree|larkee/)) return { category: 'firewood' };
  if (has(t, /^unload/)) return { category: 'unload' };
  if (has(t, /taj[eu]l|fire mistree|fire$/)) return P('fire', 'Tajul', 'fire');

  // Mud and field
  if (has(t, /poter gola|^pot |porisk|poter/)) return has(t, /mud/) ? P('mud', has(t, /emran/) ? 'Emran' : undefined, 'mud') : { category: 'field' };
  if (has(t, /shaalom/)) return P('mud', 'Shaalom Bhai', 'mud');
  if (has(t, /shahin/)) return P('mud', 'Shahin', 'mud');
  if (has(t, /humayun/)) return P('mud', 'Humayun', 'mud');
  if (has(t, /no[zj]ir mud/)) return P('mud', 'Nozir', 'mud');
  if (has(t, /^mud (labour)|labour .*mud/)) return { category: 'labour', qty: firstNumberAtRate(t, amount, 380, 1000), unit: 'roj' };
  if (has(t, /\bmud\b/)) return { category: 'mud' };
  if (has(t, /balu|sand/)) return { category: 'sand' };
  if (has(t, /veku|lobat|lovat/)) return P('veku', has(t, /kobir/) ? 'Kobir (veku)' : undefined, 'supplier');
  if (has(t, /trac?k?tor|^driver/)) return { category: 'tractor' };
  if (has(t, /polithin|tripal|\bogla|rain coat/) && !has(t, /balis/)) return { category: 'polythene' };

  // Everything around the field
  if (has(t, /biddut|electri|bulb|balb|transform|transmit|holder|torch/)) return { category: 'electric' };
  if (has(t, /medicine/)) return { category: 'medicine' };
  if (has(t, /timber mistree|sho?hid (mistree|bhai \d)|shahid mistree/)) {
    const q = firstNumberAtRate(t, amount, 900, 1100);
    return { category: 'mistree', qty: q, unit: q ? 'roj' : undefined };
  }
  if (has(t, /forma|former pipe|forome|machine|mechine|motor|vular|chula|chaka|chakka|beyaring|be[l]l |belt|shape|jalai|zalai|ricksh?a|gharee|ghare r|filter|tube|taiyer|(?<!tar ?)kata|nat |nut|pipe|dram|wheel|shiris|malamal|ring|cheline|mal babod/) && !has(t, /polithin|pickup|cutting purpose/))
    return { category: 'machine' };
  if (has(t, /nasta|bazar|cha (&|saban|&)|shoap|khorak/)) return { category: 'bazar' };
  if (has(t, /sui?per/)) return { category: 'office' };
  if (has(t, /mail mistree|mistree|art mistree|paint mistree/)) return { category: 'mistree' };
  if (has(t, /labour|\broj\b|\broz\b/)) {
    const q = firstNumberAtRate(t, amount, 380, 1000);
    return { category: 'labour', qty: q, unit: q ? 'roj' : undefined };
  }
  if (has(t, /timber|bamboo|\btin\b|tarkata|tar ?kata|tar\b|kodal|velcha|ispat|cement|paint|kachi|balte|gamcha|roshi|jaru|col ar|kolos|tuwa|tala|khacha|sigol|tule|rabis|suta|kobja|salt|dain|chamoch|najir/)) return { category: 'materials' };
  if (has(t, /chair/)) return { category: 'office' };
  if (has(t, /jatayat|transport|rent|van |pickup|road/)) return { category: 'transport' };
  if (has(t, /hanif sab/)) return { category: 'other_out', party: { name: 'Hanif Sab', type: 'other' } };
  if (has(t, /khata|pen|office|harpic|chair|mobile|cc camera|bed cover|balis|tosok|lap |home|calculator|cost|bajay|bazay|office khoroj/)) return { category: 'office' };
  if (has(t, /hanif/)) return { category: 'other_out', party: { name: 'Hanif Sab', type: 'other' } };
  if (has(t, /mostofa/)) return { category: 'other_out', party: { name: 'Mostofa', type: 'other' } };
  if (has(t, /johir/)) return { category: 'other_out', party: { name: 'Johir Bhai (Lalmai)', type: 'other' } };
  if (has(t, /salim/)) return { category: 'other_out', party: { name: 'Salim Bhai (Joykanta)', type: 'other' } };
  if (has(t, /no[zj]ir/)) return { category: 'other_out', party: { name: 'Nojir (Lalmai)', type: 'other' } };
  if (has(t, /joshim/)) return { category: 'other_out', party: { name: 'Joshim (Lalmai)', type: 'other' } };
  return { category: 'other_out' };
}
