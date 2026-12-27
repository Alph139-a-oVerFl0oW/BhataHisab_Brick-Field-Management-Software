import { redirect } from 'next/navigation';

/** Loans are part of payables and receivables now. */
export default function Loans() { redirect('/payables'); }
