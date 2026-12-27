import { ui } from '@/lib/ui';
import type { Search } from '@/lib/list';
import { CollectWindow } from '@/components/windows/CollectWindow';

export const generateMetadata = async () => ({ title: (await ui()).tr('Due collection') });
export default function Page(p: { searchParams: Search }) { return <CollectWindow {...p} />; }
