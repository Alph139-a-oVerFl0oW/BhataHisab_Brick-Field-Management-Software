import { EntryWindow } from '@/components/windows/EntryWindow';

/** The same form, opened over the page the person is on. */
export default function Over(p: { params: Promise<{ id: string }> }) { return <EntryWindow {...p} over />; }
