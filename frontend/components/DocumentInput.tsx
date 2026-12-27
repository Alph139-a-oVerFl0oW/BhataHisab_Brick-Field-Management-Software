'use client';
import { useState, type ChangeEvent } from 'react';
import { useUi } from './UiProvider';

const read = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = no; r.readAsDataURL(b); });

/** A photo is made smaller on this device before it is sent, so it also works on a slow phone connection. */
export function DocumentInput() {
  const { tr } = useUi();
  const [data, setData] = useState(''), [name, setName] = useState(''), [err, setErr] = useState('');
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setData(''); setErr('');
    if (!f) return;
    setName(f.name);
    try {
      if (f.type === 'application/pdf') {
        if (f.size > 2.5e6) { setErr(tr('This PDF is larger than 2.5 MB. A photo of the receipt works too.')); return; }
        setData(await read(f));
        return;
      }
      const img = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const small = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.75));
      if (!small) throw new Error();
      setData(await read(small)); setName(f.name.replace(/\.\w+$/, '') + '.jpg');
    } catch { setErr(tr('This photo could not be used. Choose another one.')); }
  };
  return <label className="wide">{tr('Receipt or document')}{' '}<span className="hint">{tr('photo or PDF, if any')}</span><input type="file" accept="image/*,application/pdf" onChange={pick} /><input type="hidden" name="document" value={data} /><input type="hidden" name="document_name" value={data ? name : ''} />{err && <span className="msg err">{err}</span>}</label>;
}
