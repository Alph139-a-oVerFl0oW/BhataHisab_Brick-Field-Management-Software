'use client';
import { useRef, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { FileText, Folder, FolderInput, FolderPlus, LoaderCircle, Pencil, Trash2, Upload, X } from 'lucide-react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { Popup, toast } from './Window';
import { shrink } from '@/lib/shrink';
import { link } from '@/lib/list';
import { deleteFiles, moveFiles, renameFile, saveFolder, uploadFile } from '@/app/actions';

export type Dir = { id: number; parent_id: number | null; name: string; n: number };
export type Doc = { id: number; folder_id: number | null; name: string; mime: string; size: number; thumb: string | null; at: string };

export function FolderForm({ parent, row }: { parent?: number; row?: Dir }) {
  const { tr } = useUi();
  return <ActionForm action={saveFolder} submit={row ? tr('Save changes') : tr('Save folder')}>{row ? <input type="hidden" name="id" value={row.id} /> : <input type="hidden" name="parent_id" value={parent ?? ''} />}<label>{tr('Folder name')}<input name="name" required maxLength={120} autoComplete="off" autoFocus defaultValue={row?.name} placeholder={tr('for example: licences')} /></label></ActionForm>;
}

/** The two buttons above the files. Several files can be chosen at once; they are sent one after the other. */
export function LibraryButtons({ folder }: { folder?: number }) {
  const { tr, num } = useUi();
  const input = useRef<HTMLInputElement>(null), [at, setAt] = useState<[number, number] | null>(null), [bad, setBad] = useState<string[]>([]);
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const list = [...(e.target.files ?? [])], wrong: string[] = [];
    e.target.value = ''; setBad([]);
    let sent = 0;
    for (const [i, f] of list.entries()) {
      setAt([i + 1, list.length]);
      try {
        const x = await shrink(f), d = new FormData();
        d.set('folder_id', folder ? String(folder) : ''); d.set('document', x.data); d.set('document_name', x.name); d.set('document_thumb', x.thumb);
        const r = await uploadFile(d);
        if (r.error) wrong.push(`${f.name}: ${r.error}`); else sent++;
      } catch (x) { wrong.push(`${f.name}: ${tr((x as Error).message.startsWith('This ') ? (x as Error).message : 'No connection to the server. Check the internet, then look at the list before saving again.')}`); }
    }
    setAt(null); setBad(wrong);
    if (sent) toast(tr('Uploaded: {n}', { n: num(sent) }));
  };
  return <>
    <Popup label={tr('New folder')} look="btn soft" icon={<FolderPlus size={18} aria-hidden />}><FolderForm parent={folder} /></Popup>
    <button type="button" className="btn" disabled={Boolean(at)} onClick={() => input.current?.click()}>{at ? <LoaderCircle size={18} className="spin" aria-hidden /> : <Upload size={18} aria-hidden />}{at ? tr('Uploading {a} of {b}', { a: num(at[0]), b: num(at[1]) }) : tr('Upload')}</button>
    <input ref={input} type="file" multiple hidden accept="image/*,application/pdf" aria-label={tr('Upload')} onChange={pick} />
    {bad.length > 0 && <div className="msg err bad-files" role="alert">{bad.map((b) => <p key={b}>{b}</p>)}</div>}
  </>;
}

/** Folders and files, as cards, as a list or as large photos. */
export function Library({ folders, files, tree, view, office, here }: { folders: Dir[]; files: Doc[]; tree: Dir[]; view: string; office: boolean; here?: number }) {
  const { tr, num, day } = useUi();
  const [on, setOn] = useState<string[]>([]);
  // Only what is on the page now counts as chosen
  const d = folders.filter((f) => on.includes(`d${f.id}`)), f = files.filter((x) => on.includes(`f${x.id}`)), n = d.length + f.length;
  const all = [...folders.map((x) => `d${x.id}`), ...files.map((x) => `f${x.id}`)];
  const tick = (k: string, name: string) => office && <input type="checkbox" className="tickbox noprint" aria-label={tr('Choose {name}', { name })} checked={on.includes(k)} onChange={(e) => setOn(e.target.checked ? [...on, k] : on.filter((x) => x !== k))} />;
  const size = (b: number) => (b < 1e6 ? `${num(Math.max(1, Math.round(b / 1024)))} KB` : `${num(Math.round(b / 1048576 * 10) / 10)} MB`);
  const chosen = <>{d.map((x) => <input key={`d${x.id}`} type="hidden" name="item_folder" value={x.id} />)}{f.map((x) => <input key={`f${x.id}`} type="hidden" name="item_file" value={x.id} />)}</>;
  const path = (x: Dir): string => { const up = tree.find((t) => t.id === x.parent_id); return up ? `${path(up)} / ${x.name}` : x.name; };
  const inside = (x: Dir): boolean => d.some((y) => y.id === x.id) || tree.some((t) => t.id === x.parent_id && inside(t));
  const photo = (x: Doc) => (x.mime === 'application/pdf' ? <span className="pdf"><FileText size={30} aria-hidden />PDF</span> : view === 'photos' ? <img src={`/api/file/${x.id}`} alt="" loading="lazy" /> : x.thumb ? <img src={`data:image/jpeg;base64,${x.thumb}`} alt="" /> : <span className="pdf"><FileText size={30} aria-hidden /></span>);
  return (
    <>
      {n > 0 && <div className="choice noprint"><b>{tr('{n} chosen', { n: num(n) })}</b>{n < all.length && <button type="button" className="btn quiet" onClick={() => setOn(all)}>{tr('Choose all')}</button>}
        {n === 1 && <Popup label={tr('Rename')} look="btn quiet" icon={<Pencil size={17} aria-hidden />}>{d[0] ? <FolderForm row={d[0]} /> : <ActionForm action={renameFile} submit={tr('Save changes')}><input type="hidden" name="id" value={f[0].id} /><label>{tr('File name')}<input name="name" required maxLength={150} autoComplete="off" defaultValue={f[0].name} /></label></ActionForm>}</Popup>}
        <Popup label={tr('Move')} title={tr('Move to another folder')} look="btn quiet" icon={<FolderInput size={17} aria-hidden />}><ActionForm action={moveFiles} submit={tr('Move')} onDone={() => setOn([])}>{chosen}<label>{tr('Move to')}<select name="to" defaultValue="">{<option value="">{tr('Documents')}</option>}{tree.filter((x) => !inside(x)).map((x) => ({ id: x.id, p: path(x) })).sort((a, b) => a.p.localeCompare(b.p)).map((x) => <option key={x.id} value={x.id} disabled={x.id === here}>{x.p}</option>)}</select></label></ActionForm></Popup>
        <ActionForm action={deleteFiles} submit={tr('Delete')} link icon={<Trash2 size={17} aria-hidden />} onDone={() => setOn([])} confirm={d.length ? tr('Delete {what} and everything in the folders? This can’t be undone.', { what: n === 1 ? d[0].name : tr('{n} chosen', { n: num(n) }) }) : tr('Delete {what}? This can’t be undone.', { what: n === 1 ? f[0]?.name : tr('{n} chosen', { n: num(n) }) })}>{chosen}</ActionForm>
        <button type="button" className="x" aria-label={tr('Choose nothing')} title={tr('Choose nothing')} onClick={() => setOn([])}><X size={18} aria-hidden /></button></div>}
      {folders.length > 0 && <ul className="dirs">{folders.map((x) => <li key={x.id} className={on.includes(`d${x.id}`) ? 'on' : ''}><Link href={link('/documents', { folder: x.id, view })}><i><Folder size={24} aria-hidden /></i><span><b>{x.name}</b><small>{x.n ? tr('{n} inside', { n: num(x.n) }) : tr('Empty')}</small></span></Link>{tick(`d${x.id}`, x.name)}</li>)}</ul>}
      {files.length > 0 && <ul className={`docs ${view || 'cards'}`}>{files.map((x) => <li key={x.id} className={on.includes(`f${x.id}`) ? 'on' : ''}><a href={`/api/file/${x.id}`} target="_blank" rel="noreferrer"><span className="face">{photo(x)}</span><span className="what"><b title={x.name}>{x.name}</b><small>{size(x.size)}, {day(x.at.slice(0, 10))}</small></span></a>{tick(`f${x.id}`, x.name)}</li>)}</ul>}
    </>
  );
}
