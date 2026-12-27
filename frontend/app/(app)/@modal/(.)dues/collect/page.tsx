import type { Search } from '@/lib/list';
import { CollectWindow } from '@/components/windows/CollectWindow';

/** The same form, opened over the page the person is on. */
export default function Over(p: { searchParams: Search }) { return <CollectWindow {...p} over />; }
