'use client';
import { useId, useState, type ChangeEvent } from 'react';
import { CloudUpload } from 'lucide-react';
import { useUi } from './UiProvider';
import { shrink, type Ready } from '@/lib/shrink';

/** One photo or PDF that is saved together with the form. */
export function DocumentInput({ label, photo }: { label?: string; photo?: boolean }) {
  const { tr } = useUi();
  const id = useId();
  const [file, setFile] = useState<Ready | null>(null), [err, setErr] = useState('');
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setFile(null); setErr('');
    if (!f) return;
    try { setFile(await shrink(f)); } catch (x) { setErr(tr((x as Error).message)); }
  };
  return <div className="wide"><label htmlFor={id}>{label ?? tr('Receipt or document')}</label><div className="drop-file">{file?.thumb ? <img src={`data:image/jpeg;base64,${file.thumb}`} alt="" className="shot" /> : <CloudUpload size={28} aria-hidden />}<b>{file?.name || (photo ? tr('Choose a photo, or drop it here') : tr('Choose a photo or PDF, or drop it here'))}</b><span className="small">{file ? tr('Choose another one') : photo ? '' : tr('PDF up to 2.5 MB')}</span><input id={id} type="file" accept={photo ? 'image/*' : 'image/*,application/pdf'} onChange={pick} /></div><input type="hidden" name="document" value={file?.data ?? ''} /><input type="hidden" name="document_name" value={file?.name ?? ''} /><input type="hidden" name="document_thumb" value={file?.thumb ?? ''} />{err && <p className="msg err" style={{ marginTop: 8 }}>{err}</p>}</div>;
}
