'use client';
import { useUi } from './UiProvider';
export function PrintButton({ label }: { label?: string }) {
  const { tr } = useUi();
  return <button type="button" className="btn quiet noprint" onClick={() => window.print()}>{label ?? tr('Print')}</button>;
}
