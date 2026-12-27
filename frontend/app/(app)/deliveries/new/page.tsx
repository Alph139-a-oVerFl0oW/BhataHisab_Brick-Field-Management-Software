import { ui } from '@/lib/ui';
import type { Search } from '@/lib/list';
import { DeliveryWindow } from '@/components/windows/DeliveryWindow';

export const generateMetadata = async () => ({ title: (await ui()).tr('New delivery') });
export default function Page(p: { searchParams: Search }) { return <DeliveryWindow {...p} />; }
