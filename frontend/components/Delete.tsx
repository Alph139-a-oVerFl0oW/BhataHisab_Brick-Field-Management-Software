import { ActionForm } from './ActionForm';
import type { Result } from '@/app/actions';
import { ui } from '@/lib/ui';
export async function Delete({ action, id, what, label }: { action: (f: FormData) => Promise<Result>; id: number; what: string; label?: string }) {
  const { tr } = await ui();
  return <ActionForm action={action} submit={label ?? tr('Delete')} link confirm={tr('Delete {what}? This can’t be undone.', { what })} className="noprint"><input type="hidden" name="id" value={id} /></ActionForm>;
}
