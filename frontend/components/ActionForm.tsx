'use client';
import { useUi } from './UiProvider';
import { Fragment, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { Result } from '@/app/actions';

/** Sends a form to a server action. Keeps what was typed if saving fails. */
export function ActionForm({ action, children, submit, className, confirm, keep, quiet, link, onDone, more, clear }: {
  action: (f: FormData) => Promise<Result>; children?: ReactNode; submit: string; className?: string; confirm?: string; keep?: boolean; quiet?: boolean; link?: boolean; onDone?: (message?: string) => void;
  /** Other ways to save: each button sends its value as "then". */
  more?: { then: string; label: string }[]; clear?: boolean;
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
    const form = e.currentTarget, data = new FormData(form), by = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (by?.name) data.set(by.name, by.value);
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
        {more?.map((m) => <button key={m.then} name="then" value={m.then} className="btn quiet" disabled={pending}>{m.label}</button>)}
        {clear && <button type="button" className="btn quiet" disabled={pending} onClick={() => { setMsg(null); setRound((n) => n + 1); }}>{tr('Clear')}</button>}
        <span role="status" className={`msg ${msg?.error ? 'err' : 'ok'}`}>{msg?.error ?? msg?.ok ?? ''}</span>
      </div>
    </form>
  );
}
