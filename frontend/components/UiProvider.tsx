'use client';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { makeUi, type Lang, type Ui } from '@/lib/ui-core';

const Ctx = createContext<Ui>(makeUi('en'));
export const useUi = () => useContext(Ctx);
export function UiProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <Ctx.Provider value={useMemo(() => makeUi(lang), [lang])}>{children}</Ctx.Provider>;
}
