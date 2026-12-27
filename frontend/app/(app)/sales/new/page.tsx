import { ui } from '@/lib/ui';
import type { Search } from '@/lib/list';
import { SaleWindow } from '@/components/windows/SaleWindow';

export const generateMetadata = async () => ({ title: (await ui()).tr('New challan') });
export default function Page(p: { searchParams: Search }) { return <SaleWindow {...p} />; }
