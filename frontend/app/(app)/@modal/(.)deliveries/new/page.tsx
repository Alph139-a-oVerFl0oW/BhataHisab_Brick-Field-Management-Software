import type { Search } from '@/lib/list';
import { DeliveryWindow } from '@/components/windows/DeliveryWindow';

/** The same form, opened over the page the person is on. */
export default function Over(p: { searchParams: Search }) { return <DeliveryWindow {...p} over />; }
