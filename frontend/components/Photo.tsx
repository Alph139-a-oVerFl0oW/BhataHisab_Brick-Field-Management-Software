'use client';
import { useState, type ChangeEvent } from 'react';
import { useUi } from './UiProvider';
import { Avatar } from './Avatar';

/** The photo is cut square and made small on this device before it is sent. */
export function Photo({ name, value }: { name?: string; value?: string | null }) {
  const { tr } = useUi();
  const [photo, setPhoto] = useState(value ?? ''), [sent, setSent] = useState(''), [bad, setBad] = useState(false);
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const img = await createImageBitmap(f), side = Math.min(img.width, img.height), c = document.createElement('canvas');
      c.width = c.height = 160;
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff'; g.fillRect(0, 0, 160, 160);
      g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160);
      const url = c.toDataURL('image/jpeg', 0.8);
      setPhoto(url); setSent(url); setBad(false);
    } catch { setBad(true); }
  };
  return (
    <div className="wide row"><Avatar name={name || '+'} photo={photo || null} size={64} /><input type="hidden" name="photo" value={sent} />
      <label style={{ flex: 1 }}>{tr('Photo')}{' '}<span className="hint">{tr('if any')}</span><input type="file" accept="image/*" onChange={pick} /></label>
      {photo && <button type="button" className="link" onClick={() => { setPhoto(''); setSent('none'); }}>{tr('Remove photo')}</button>}
      {bad && <span className="msg err">{tr('This photo could not be used. Choose another one.')}</span>}</div>
  );
}
