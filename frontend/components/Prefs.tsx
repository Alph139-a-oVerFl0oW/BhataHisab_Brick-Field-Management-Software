'use client';
import { Moon, Sun } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useUi } from './UiProvider';
import { BAR_COLOR, LANG_COOKIE, THEME_COOKIE } from '@/lib/ui-core';

const keep = (k: string, v: string) => { document.cookie = `${k}=${v}; path=/; max-age=31536000; samesite=lax`; };

/** Language and light/dark switches. The choice is remembered on this phone or computer. */
export function Prefs() {
  const router = useRouter();
  const { lang, tr } = useUi();
  const flip = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', BAR_COLOR[dark ? 'light' : 'dark']));
    keep(THEME_COOKIE, root.dataset.theme);
  };
  return (
    <div className="prefs">
      <button type="button" lang={lang === 'bn' ? 'en' : 'bn'} onClick={() => { keep(LANG_COOKIE, lang === 'bn' ? 'en' : 'bn'); router.refresh(); }}>{lang === 'bn' ? 'English' : 'বাংলা'}</button>
      <button type="button" onClick={flip}><span className="to-dark"><Moon size={16} aria-hidden />{tr('Dark mode')}</span><span className="to-light"><Sun size={16} aria-hidden />{tr('Light mode')}</span></button>
    </div>
  );
}
