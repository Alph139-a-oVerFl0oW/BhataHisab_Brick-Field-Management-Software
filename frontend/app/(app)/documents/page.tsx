import { ArrowLeft, ChevronRight, FolderOpen, Images, LayoutGrid, List } from 'lucide-react';
import Link from 'next/link';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { link, number, word, type Search } from '@/lib/list';
import { Finder } from '@/components/Lists';
import { Library, LibraryButtons, type Dir, type Doc } from '@/components/Library';

export const generateMetadata = async () => ({ title: (await ui()).tr('Documents') });
const VIEWS = [['', 'Cards', LayoutGrid], ['list', 'List', List], ['photos', 'Photos', Images]] as const;
export default async function Documents({ searchParams }: { searchParams: Search }) {
  const { tr } = await ui();
  const office = (await requireUser('documents')).role !== 'employee';
  const sp = await searchParams, folder = number(sp.folder), q = word(sp.q), view = sp.view === 'list' || sp.view === 'photos' ? sp.view : '';
  const { path, tree, folders, files } = await get<{ path: { id: number; name: string }[]; tree: Dir[]; folders: Dir[]; files: Doc[] }>('library', { folder, q });
  const here = path.at(-1), up = path.at(-2);
  return (
    <div className="stack">
      <div className="head"><div><h1>{here?.name ?? tr('Documents')}</h1><p>{tr('Licences, certificates and other papers, safe in one place.')}</p></div>{office && <div className="row noprint"><LibraryButtons folder={here?.id} /></div>}</div>
      <div className="libbar noprint">
        <nav className="crumbs" aria-label={tr('Folders')}>{here && <Link className="x" href={link('/documents', { folder: up?.id, view })} aria-label={tr('Back')} title={tr('Back')}><ArrowLeft size={19} aria-hidden /></Link>}<Link href={link('/documents', { view })} aria-current={here ? undefined : 'page'}>{tr('Documents')}</Link>{path.map((p) => <span key={p.id}><ChevronRight size={16} aria-hidden /><Link href={link('/documents', { folder: p.id, view })} aria-current={p === here ? 'page' : undefined}>{p.name}</Link></span>)}</nav>
        <nav className="tabs" aria-label={tr('View')}>{VIEWS.map(([v, label, Icon]) => <Link key={v} href={link('/documents', { folder, q, view: v })} aria-current={v === view || undefined}><Icon size={17} aria-hidden />{tr(label)}</Link>)}</nav>
      </div>
      <Finder q={q} search={tr('File or folder, in all folders')} keep={{ folder, view }} reset={q ? link('/documents', { folder, view }) : undefined} />
      <Library key={`${folder}|${q}`} folders={folders} files={files} tree={tree} view={view} office={office} here={here?.id} />
      {!folders.length && !files.length && <div className="sheet empty"><FolderOpen size={34} aria-hidden /><p>{q ? tr('Nothing found.') : tr('This folder is empty.')}</p>{office && !q && <p className="small">{tr('Use “Upload” to add photos and PDFs, or make a folder first.')}</p>}</div>}
    </div>
  );
}
