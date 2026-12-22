import { ui } from '@/lib/ui';
/** Positive: the brick field owes this person. Negative: this person holds money or owes it. */
export async function Balance({ type, v }: { type: string; v: number }) {
  const { tr, tk } = await ui();
  if (Math.abs(v) < 0.01) return <span className="muted">{tr('Settled')}</span>;
  const label = type === 'owner' && v > 0 ? tr('put in') : v > 0 ? tr('you owe') : type === 'customer' || type === 'lender' ? tr('owes you') : tr('paid ahead');
  return <><span className="strong">{tk(Math.abs(v))}</span><span className="sub">{label}</span></>;
}
