import type { Search } from '@/lib/list';
import { PaymentWindow } from '@/components/windows/PaymentWindow';

/** The same form, opened over the page the person is on. */
export default function Over(p: { searchParams: Search }) { return <PaymentWindow {...p} over />; }
