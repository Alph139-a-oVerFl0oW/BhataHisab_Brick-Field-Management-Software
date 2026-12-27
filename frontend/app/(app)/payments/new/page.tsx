import { ui } from '@/lib/ui';
import type { Search } from '@/lib/list';
import { PaymentWindow } from '@/components/windows/PaymentWindow';

export const generateMetadata = async () => ({ title: (await ui()).tr('Payment') });
export default function Page(p: { searchParams: Search }) { return <PaymentWindow {...p} />; }
