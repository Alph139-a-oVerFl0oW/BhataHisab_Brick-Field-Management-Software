import type { Search } from '@/lib/list';
import { SaleWindow } from '@/components/windows/SaleWindow';

/** The same form, opened over the page the person is on. */
export default function Over(p: { searchParams: Search }) { return <SaleWindow {...p} over />; }
