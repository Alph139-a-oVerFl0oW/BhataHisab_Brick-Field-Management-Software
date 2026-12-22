import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { LANG_COOKIE, makeUi, THEME_COOKIE, type Theme } from './ui-core';

export const ui = cache(async () => makeUi((await cookies()).get(LANG_COOKIE)?.value === 'bn' ? 'bn' : 'en'));
export async function theme(): Promise<Theme> {
  const t = (await cookies()).get(THEME_COOKIE)?.value;
  return t === 'dark' || t === 'light' ? t : '';
}
