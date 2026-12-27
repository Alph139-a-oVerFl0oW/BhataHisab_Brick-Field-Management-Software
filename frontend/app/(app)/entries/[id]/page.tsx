import { ui } from '@/lib/ui';
import { EntryWindow } from '@/components/windows/EntryWindow';

export const generateMetadata = async () => ({ title: (await ui()).tr('Entry') });
export default function Page(p: { params: Promise<{ id: string }> }) { return <EntryWindow {...p} />; }
