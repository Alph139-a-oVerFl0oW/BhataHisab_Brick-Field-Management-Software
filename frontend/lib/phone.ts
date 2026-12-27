import { latinDigits } from './format';

/** 01712-345678 or ০১৭১২৩৪৫৬৭৮ becomes 8801712345678. Anything else is not a mobile number. */
export const mobile = (p: string | null | undefined) => { const m = /^(?:88)?(01[3-9]\d{8})$/.exec(latinDigits(p ?? '').replace(/\D/g, '')); return m ? `88${m[1]}` : null; };
/** The address that starts a call from a phone. */
export const callLink = (p: string) => `tel:${latinDigits(p).replace(/[^\d+]/g, '')}`;
