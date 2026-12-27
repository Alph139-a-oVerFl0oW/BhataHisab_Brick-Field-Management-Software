'use client';
import { useUi } from './UiProvider';
import { Fragment, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle } from 'lucide-react';
import type { Result } from '@/app/actions';
import { Ask, toast, useWindow } from './Window';

/** Sends a form to a server action. Keeps what was typed if saving fails. In a window, saving closes the window unless "stay" is set. */
export function ActionForm({ action, children, submit, className, confirm, keep, quiet, link, onDone, more, clear, stay, icon }: {
  action: (f: FormData) => Promise<Result>; children?: ReactNode; submit: string; className?: string; confirm?: string; keep?: boolean; quiet?: boolean; link?: boolean; onDone?: (message?: string) => void;
  /** Other ways to save: each button sends its value as "then". */
  more?: { then: string; label: string; icon?: ReactNode }[]; clear?: boolean; stay?: boolean; icon?: ReactNode;
}) {
  const { tr } = useUi();
  const [msg, setMsg] = useState<Result | null>(null), [round, setRound] = useState(0), [ask, setAsk] = useState<(() => void) | null>(null);
  const [pending, start] = useTransition();
  const busy = useRef(false), router = useRouter(), win = useWindow();
  const send = (form: HTMLFormElement, data: FormData) => {
    if (busy.current) return;
    busy.current = true;
    start(async () => {
      try {
        const r = await action(data);
        const away = !r.error && (link || (win && !stay));
        setMsg(away ? null : r);
        if (!r.error) { onDone?.(r.ok); if (away || r.go) toast(r.ok); }
        if (r.go) {
          if (win?.route) router.replace(r.go); else { win?.close(); router.push(r.go); }
        } else if (!r.error) {
          if (win && !stay && !link) win.close();
          else if (!keep) { form.reset(); setRound((n) => n + 1); }
        }
      } catch {
        setMsg({ error: tr('No connection to the server. Check the internet, then look at the list before saving again.') });
      } finally { busy.current = false; }
    });
  };
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); e.stopPropagation();
    const form = e.currentTarget, data = new FormData(form), by = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (by?.name) data.set(by.name, by.value);
    if (confirm) setAsk(() => () => send(form, data)); else send(form, data);
  };
  const spin = pending && <LoaderCircle size={18} className="spin" aria-hidden />;
  return (
    <form onSubmit={onSubmit} className={className}>
      <Fragment key={round}>{children}</Fragment>
      <div className={link ? 'linkform' : 'actions'}>
        <button className={link ? 'link' : quiet ? 'btn quiet' : 'btn primary'} disabled={pending}>{spin || icon}{pending ? tr('Saving…') : submit}</button>
        {more?.map((m) => <button key={m.then} name="then" value={m.then} className="btn soft" disabled={pending}>{m.icon}{m.label}</button>)}
        {clear && <button type="button" className="btn quiet clear" disabled={pending} onClick={() => { setMsg(null); setRound((n) => n + 1); }}>{tr('Clear')}</button>}
        <span role="status" className={`msg ${msg?.error ? 'err' : 'ok'}`}>{msg?.error ?? msg?.ok ?? ''}</span>
      </div>
      {ask && <Ask text={confirm!} yes={submit} no={tr('Cancel')} danger={link} onNo={() => setAsk(null)} onYes={() => { setAsk(null); ask(); }} />}
    </form>
  );
}
