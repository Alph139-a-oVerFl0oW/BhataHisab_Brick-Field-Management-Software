'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { previewImport, runImport, type Preview } from '@/app/actions';
import { useUi } from './UiProvider';

export function ImportPanel() {
  const { tr, day, num, tk } = useUi();
  const [file, setFile] = useState<File | null>(null);
  const [p, setP] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const router = useRouter();
  const data = () => { const f = new FormData(); if (file) f.set('file', file); return f; };
  const go = (fn: () => Promise<void>) => start(async () => { setError(''); try { await fn(); } catch { setError(tr('No connection to the server. Try again.')); } });
  return (
    <div className="stack">
      <div className="sheet">
        <h2>{tr('Choose the khata file')}</h2>
        <label>{tr('Excel file (.xlsx)')}<input type="file" accept=".xlsx" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setP(null); setError(''); }} /></label>
        <div className="actions row" style={{ marginTop: 14 }}>
          <button className="btn" disabled={!file || pending} onClick={() => go(async () => { const r = await previewImport(data()); if (r.error !== undefined) setError(r.error); else setP(r); })}>{pending && !p ? tr('Reading…') : tr('Check file')}</button>
          <span role="status" className="msg err">{error}</span>
        </div>
      </div>
      {p && <>
        <dl className="figures">
          <div><dt>{tr('Dates')}</dt><dd style={{ fontSize: 17, whiteSpace: 'normal' }}>{tr('{a} to {b}', { a: day(p.summary.from), b: day(p.summary.to) })}</dd></div>
          <div><dt>{tr('Entries')}</dt><dd>{num(p.count)}</dd></div>
          <div><dt>{tr('Received')}</dt><dd>{tk(p.summary.received)}</dd></div>
          <div><dt>{tr('Spent')}</dt><dd>{tk(p.summary.spent)}</dd></div>
          <div><dt>{tr('Closing cash')}</dt><dd>{tk(p.summary.closing)}</dd></div>
        </dl>
        <div className="sheet">
          <h2>{tr('{n} things to know', { n: num(p.issues.length) })}</h2>
          <p className="muted">{tr('The import handles these as described. You can correct any of them later in the cash book.')}</p>
          <div className="scroll"><table><thead><tr><th>{tr('Where')}</th><th>{tr('What was found')}</th></tr></thead><tbody>{p.issues.map((i, k) => <tr key={k}><td>{i.where}</td><td>{i.text}</td></tr>)}</tbody></table></div>
          <p style={{ margin: '14px 0' }}>{tr('Also imported: {s} brick sales, {c} coal purchases, {a} of season advances paid outside the cash book, weekly production and team headcounts.', { s: num(p.sales.length), c: num(p.bills.length), a: tk(p.summary.direct) })}</p>
          <button className="btn" disabled={pending} onClick={() => go(async () => { const r = await runImport(data()); if (r.error) setError(r.error); else router.push(r.go!); })}>{pending ? tr('Importing…') : tr('Import {n} entries', { n: num(p.count) })}</button>
        </div>
      </>}
    </div>
  );
}
