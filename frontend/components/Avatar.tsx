/** Photo, or the first letters of the name. */
export function Avatar({ name, photo, size = 40 }: { name: string; photo?: string | null; size?: number }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
  // eslint-disable-next-line @next/next/no-img-element
  return photo ? <img src={photo} alt="" width={size} height={size} className="avatar" /> : <span className="avatar" aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.38 }}>{letters}</span>;
}
