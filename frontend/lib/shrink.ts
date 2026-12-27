export type Ready = { data: string; name: string; thumb: string };
const read = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = no; r.readAsDataURL(b); });
const draw = (img: ImageBitmap, most: number) => {
  const k = Math.min(1, most / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return c;
};

/** Makes a photo smaller on this device before it is sent, so it also works on a slow phone connection. Throws a message to translate. */
export async function shrink(f: File): Promise<Ready> {
  if (f.type === 'application/pdf') {
    if (f.size > 2.5e6) throw new Error('This PDF is larger than 2.5 MB. A photo of the receipt works too.');
    return { data: await read(f), name: f.name, thumb: '' };
  }
  try {
    const img = await createImageBitmap(f), small = await new Promise<Blob | null>((ok) => draw(img, 1600).toBlob(ok, 'image/jpeg', 0.75));
    return { data: await read(small!), name: f.name.replace(/\.\w+$/, '') + '.jpg', thumb: draw(img, 160).toDataURL('image/jpeg', 0.6).split(',')[1] };
  } catch { throw new Error('This photo could not be used. Choose another one.'); }
}
