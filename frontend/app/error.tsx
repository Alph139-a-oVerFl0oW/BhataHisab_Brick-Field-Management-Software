'use client';
import { useUi } from '@/components/UiProvider';
export default function ErrorPage({ reset }: { reset: () => void }) {
  const { tr } = useUi();
  return <main className="main"><h1>{tr('This page could not load')}</h1><p style={{ margin: '10px 0 16px' }}>{tr('The backend server may be busy or not connected. Your saved records are not affected.')}</p><button className="btn" onClick={reset}>{tr('Try again')}</button></main>;
}
