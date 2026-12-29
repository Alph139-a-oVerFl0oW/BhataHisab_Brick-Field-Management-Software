'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { CircleCheck, X } from 'lucide-react';
import { useUi } from './UiProvider';

/** Forms use this to close the window they are in after saving. */
type Win = { close: () => void; route: boolean } | null;
const WindowContext = createContext<Win>(null);
export const useWindow = () => useContext(WindowContext);

const EVENT = 'bh-toast';
export const toast = (text?: string) => { if (text) window.dispatchEvent(new CustomEvent(EVENT, { detail: text })); };
/** A short message in the corner after something is saved. */
export function Toaster() {
  const [list, setList] = useState<{ id: number; text: string }[]>([]);
  useEffect(() => {
    const add = (e: Event) => {
      const id = Date.now() + Math.random();
      setList((l) => [...l.slice(-2), { id, text: (e as CustomEvent<string>).detail }]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 4500);
    };
    window.addEventListener(EVENT, add);
    return () => window.removeEventListener(EVENT, add);
  }, []);
  return <div className="toasts noprint" role="status">{list.map((t) => <p key={t.id} className="toast"><CircleCheck size={20} aria-hidden />{t.text}</p>)}</div>;
}

/** A window over the page. It asks before throwing away what was typed. */
export function Dialog({ title, sub, wide, route = false, close, children }: { title: string; sub?: string; wide?: boolean; route?: boolean; close: () => void; children: ReactNode }) {
  const { tr } = useUi();
  const ref = useRef<HTMLDialogElement>(null), head = useRef<HTMLHeadingElement>(null), typed = useRef(false);
  const [ask, setAsk] = useState(false);
  // the title takes the focus, so the close button is not marked and no phone keyboard jumps up
  useEffect(() => { const d = ref.current; if (d && !d.open) { d.showModal(); head.current?.focus(); } return () => d?.close(); }, []);
  const leave = () => (typed.current ? setAsk(true) : close());
  return (
    <dialog ref={ref} className={wide ? 'win wide-win' : 'win'} aria-label={title} onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); leave(); } }} onInput={() => { typed.current = true; }}>
      <header className="win-head"><div><h2 ref={head} tabIndex={-1}>{title}</h2>{sub && <p>{sub}</p>}</div><button type="button" className="x" aria-label={tr('Close')} title={tr('Close')} onClick={leave}><X size={20} aria-hidden /></button></header>
      <div className="win-body"><WindowContext.Provider value={{ close, route }}>{children}</WindowContext.Provider></div>
      {ask && <Ask text={tr('Close without saving? What you typed will be lost.')} yes={tr('Close without saving')} no={tr('Keep writing')} danger onYes={close} onNo={() => setAsk(false)} />}
    </dialog>
  );
}

/** A yes or no question in the app’s own look. */
export function Ask({ text, yes, no, danger, onYes, onNo }: { text: string; yes: string; no: string; danger?: boolean; onYes: () => void; onNo: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  return <dialog ref={ref} className="ask" aria-label={text} onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onNo(); }}><p>{text}</p><div className="row"><button type="button" className="btn quiet" onClick={onNo}>{no}</button><button type="button" className={danger ? 'btn danger yes' : 'btn yes'} onClick={onYes}>{yes}</button></div></dialog>;
}

/** A button that opens its form in a window. */
export function Popup({ label, title, sub, icon, look = 'btn', wide, children }: { label: string; title?: string; sub?: string; icon?: ReactNode; look?: string; wide?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return <><button type="button" className={`${look} noprint`} onClick={() => setOpen(true)}>{icon}{label}</button>{open && <Dialog title={title ?? label} sub={sub} wide={wide} close={close}>{children}</Dialog>}</>;
}

/** A form with its own address. Over a page, closing goes back to that page; opened directly, it goes to the list. */
export function RouteWindow({ title, sub, wide, over, back, children }: { title: string; sub?: string; wide?: boolean; over?: boolean; back: string; children: ReactNode }) {
  const router = useRouter();
  return <Dialog title={title} sub={sub} wide={wide} route close={() => (over ? router.back() : router.push(back))}>{children}</Dialog>;
}
