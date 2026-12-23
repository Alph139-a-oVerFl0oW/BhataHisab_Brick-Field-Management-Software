'use client';
import { useUi } from './UiProvider';
import { Fragment, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { Result } from '@/app/actions';

/** Sends a form to a server action. Keeps what was typed if saving fails. */
export function ActionForm({ action, children, submit, className, confirm, keep, quiet, link, onDone }: {
  action: (f: FormData) => Promise<Result>; children?: ReactNode; submit: string; className?: string; confirm?: string; keep?: boolean; quiet?: boolean; link?: boolean; onDone?: (message?: string) => void;
}) {
  const { tr } = useUi();
  const [msg, setMsg] = useState<Result | null>(null);
  const [round, setRound] = useState(0);
  const [pending, start] = useTransition();
  const busy = useRef(false);
  const router = useRouter();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy.current || (confirm && !window.confirm(confirm))) return;
    const form = e.currentTarget, data = new FormData(form);
    busy.current = true;
    start(async () => {
      try {
        const r = await action(data);
        setMsg(r);
        if (!r.error) onDone?.(r.ok);
        if (r.go) router.push(r.go);
        else if (!r.error && !keep) { form.reset(); setRound((n) => n + 1); }
      } catch {
        setMsg({ error: tr('No connection to the server. Check the internet, then look at the list before saving again.') });
      } finally { busy.current = false; }
    });
  };
  return (
    <form onSubmit={onSubmit} className={className}>
      <Fragment key={round}>{children}</Fragment>
      <div className={link ? undefined : 'actions'}>
        <button className={link ? 'link' : quiet ? 'btn quiet' : 'btn'} disabled={pending}>{pending ? tr('Saving…') : submit}</button>
        <span role="status" className={`msg ${msg?.error ? 'err' : 'ok'}`}>{msg?.error ?? msg?.ok ?? ''}</span>
      </div>
    </form>
  );
}
