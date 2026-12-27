import { redirect } from 'next/navigation';

export default async function Loan({ params }: { params: Promise<{ id: string }> }) { redirect(`/payables/${encodeURIComponent((await params).id)}`); }
