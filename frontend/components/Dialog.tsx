'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import type { Result } from '@/app/actions';

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const { tr } = useUi();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} onClose={close} aria-label={title}><div className="head"><h2>{title}</h2><button type="button" className="btn quiet" onClick={() => ref.current?.close()}>{tr('Close')}</button></div>{children}</dialog>;
}

/** A small link that opens a form over the page, and closes when it is saved. */
export function PopForm({ label, title, submit, action, children }: { label: string; title: string; submit: string; action: (f: FormData) => Promise<Result>; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className="link plain noprint" onClick={() => setOpen(true)}>{label}</button>
    {open && <Dialog title={title} close={() => setOpen(false)}><ActionForm action={action} submit={submit} keep onDone={() => setOpen(false)}>{children}</ActionForm></Dialog>}</>;
}
