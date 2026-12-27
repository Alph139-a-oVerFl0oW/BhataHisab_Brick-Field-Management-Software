'use client';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Printer } from 'lucide-react';
import { useUi } from './UiProvider';
export function PrintButton({ label }: { label?: string }) {
  const { tr } = useUi();
  return <button type="button" className="btn quiet noprint" onClick={() => window.print()}><Printer size={18} aria-hidden />{label ?? tr('Print')}</button>;
}

/** After "Save and print": opens the print window once, then a reload does not print again. */
export function AutoPrint() {
  const router = useRouter(), path = usePathname();
  useEffect(() => {
    const t = setTimeout(() => { window.print(); router.replace(path, { scroll: false }); }, 500);
    return () => clearTimeout(t);
  }, [router, path]);
  return null;
}
