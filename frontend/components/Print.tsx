'use client';
import { useEffect } from 'react';
import { useUi } from './UiProvider';
export function PrintButton({ label }: { label?: string }) {
  const { tr } = useUi();
  return <button type="button" className="btn quiet noprint" onClick={() => window.print()}>{label ?? tr('Print')}</button>;
}

/** After "Save and print": opens the print window once, then a reload does not print again. */
export function AutoPrint() {
  useEffect(() => {
    const t = setTimeout(() => { window.history.replaceState(null, '', window.location.pathname); window.print(); }, 500);
    return () => clearTimeout(t);
  }, []);
  return null;
}
