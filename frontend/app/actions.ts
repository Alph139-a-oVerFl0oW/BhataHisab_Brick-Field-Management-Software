'use server';
import { revalidatePath } from 'next/cache';
import { backendUrl, call, dropSession, keepSession } from '@/lib/api';
import { ui } from '@/lib/ui';
import { parseWorkbook, type ImportResult } from '@/lib/excel-import';

export type Result = { ok?: string; error?: string; go?: string };
const offline = async () => (await ui()).tr('The backend server did not answer. Check the list before saving again.');

/** Sends a form to the PHP backend, which checks and saves it. */
async function post(path: string, body: unknown): Promise<Result> {
  try {
    const { status, data } = await call(path, { method: 'POST', body });
    if (status === 401) { await dropSession(); return { error: data.error, go: '/login' }; }
    if (status >= 400) return { error: data.error ?? (await ui()).tr('It was not saved because of a server problem. Try again.') };
    revalidatePath('/', 'layout');
    return data;
  } catch (e) {
    console.error(e);
    return { error: await offline() };
  }
}
/** Fields named item_… repeat, so they are sent as lists. */
const fields = (f: FormData) => {
  const out: Record<string, unknown> = {};
  for (const k of new Set(f.keys())) if (!k.startsWith('$')) out[k] = k.startsWith('item_') ? f.getAll(k) : f.get(k);
  return out;
};
async function signIn(path: string, f: FormData): Promise<Result> {
  if (!backendUrl()) return { error: (await ui()).tr('BACKEND_URL is not set in Vercel.') };
  try {
    const { status, data } = await call(path, { method: 'POST', body: fields(f), open: true });
    if (status >= 400 || !data.token) return { error: data.error ?? (await ui()).tr('The backend has a problem. Check its .env file and database.') };
    await keepSession(data.token, data.days);
    return { go: '/' };
  } catch (e) {
    console.error(e);
    return { error: (await ui()).tr('The backend server did not answer. Check BACKEND_URL and the hosting.') };
  }
}

export async function setup(f: FormData) { return signIn('setup', f); }
export async function login(f: FormData) { return signIn('login', f); }
export async function logout(): Promise<Result> {
  await call('logout', { method: 'POST', body: {} }).catch(() => {});
  await dropSession();
  return { go: '/login' };
}

export async function saveEntry(f: FormData) { return post('entries', fields(f)); }
export async function deleteEntry(f: FormData) { return post('entries/delete', fields(f)); }
export async function closeDay(f: FormData) { return post('days/close', fields(f)); }
export async function reopenDay(f: FormData) { return post('days/reopen', fields(f)); }
export async function saveSale(f: FormData) { return post('sales', fields(f)); }
export async function savePayment(f: FormData) { return post('payments', fields(f)); }
export async function deletePayment(f: FormData) { return post('payments/delete', fields(f)); }
export async function deleteDocument(f: FormData) { return post('documents/delete', fields(f)); }
/** Money from a customer who owes nothing is kept as an advance. */
export async function collectDue(f: FormData) { return post(f.get('party_id') ? 'receipts/due' : 'receipts/advance', fields(f)); }
export async function saveDeposit(f: FormData) { return post('receipts/advance', fields(f)); }
export async function settleAdvance(f: FormData) { return post('receipts/settle', fields(f)); }
export async function savePromise(f: FormData) { return post('dues/promise', fields(f)); }
export async function planDelivery(f: FormData) { return post('deliveries/plan', fields(f)); }
export async function saveUnload(f: FormData) { return post('unloads', { item_type: [], item_qty: [], item_id: [], ...fields(f) }); }
export async function deleteUnload(f: FormData) { return post('unloads/delete', fields(f)); }
export async function changeStock(f: FormData) { return post('stock', fields(f)); }
export async function deleteStockChange(f: FormData) { return post('stock/delete', fields(f)); }
export async function deleteSale(f: FormData) { return post('sales/delete', fields(f)); }
export async function saveParty(f: FormData) { return post('parties', fields(f)); }
export async function saveCustomer(f: FormData) { return post('customers', fields(f)); }
export async function mergeParty(f: FormData) { return post('parties/merge', fields(f)); }
export async function deleteParty(f: FormData) { return post('parties/delete', fields(f)); }
export async function saveBill(f: FormData) { return post('bills', fields(f)); }
export async function deleteBill(f: FormData) { return post('bills/delete', fields(f)); }
export async function saveProduction(f: FormData) { return post('production', fields(f)); }
export async function deleteProduction(f: FormData) { return post('production/delete', fields(f)); }
export async function saveHeadcount(f: FormData) { return post('headcounts', fields(f)); }
export async function deleteHeadcount(f: FormData) { return post('headcounts/delete', fields(f)); }
export async function saveSettings(f: FormData) { return post('settings', fields(f)); }
export async function saveCategory(f: FormData) { return post('categories', fields(f)); }
export async function saveSeason(f: FormData) { return post('seasons', fields(f)); }
export async function saveRound(f: FormData) { return post('rounds', fields(f)); }
export async function deleteRound(f: FormData) { return post('rounds/delete', fields(f)); }
export async function saveDelivery(f: FormData) { return post('deliveries', fields(f)); }
export async function deleteDelivery(f: FormData) { return post('deliveries/delete', fields(f)); }
export async function saveMaterial(f: FormData) { return post('materials', fields(f)); }
export async function deleteMaterial(f: FormData) { return post('materials/delete', fields(f)); }
export async function saveMove(f: FormData) { return post('materials/move', fields(f)); }
export async function deleteMove(f: FormData) { return post('materials/move/delete', fields(f)); }
export async function sendSms(f: FormData) { return post('dues/sms', fields(f)); }
export async function saveUser(f: FormData) { return post('users', { item_weekend: [], item_access: [], ...fields(f) }); }
export async function saveProfile(f: FormData) { return post('me', fields(f)); }
export async function saveCredentials(f: FormData) { return post('users/credentials', fields(f)); }
export async function deleteUser(f: FormData) { return post('users/delete', fields(f)); }
export async function saveShift(f: FormData) { return post('shifts', fields(f)); }
export async function deleteShift(f: FormData) { return post('shifts/delete', fields(f)); }
export async function changePassword(f: FormData) { return post('me/password', fields(f)); }
export async function saveGoods(f: FormData) { return post('goods', fields(f)); }
export async function moveGoods(f: FormData) { return post('goods/move', fields(f)); }
export async function returnGoods(f: FormData) { return post('goods/back', fields(f)); }
export async function deleteGoodsMove(f: FormData) { return post('goods/move/delete', fields(f)); }
export async function deleteGoods(f: FormData) { return post('goods/delete', fields(f)); }
export async function saveFolder(f: FormData) { return post('library/folder', fields(f)); }
export async function uploadFile(f: FormData) { return post('library/upload', fields(f)); }
export async function renameFile(f: FormData) { return post('library/rename', fields(f)); }
export async function moveFiles(f: FormData) { return post('library/move', fields(f)); }
export async function deleteFiles(f: FormData) { return post('library/delete', fields(f)); }
export async function saveTask(f: FormData) { return post('tasks', fields(f)); }
export async function doneTask(f: FormData) { return post('tasks/done', fields(f)); }
export async function deleteTask(f: FormData) { return post('tasks/delete', fields(f)); }
export async function saveVehicle(f: FormData) { return post('vehicles', fields(f)); }
export async function deleteVehicle(f: FormData) { return post('vehicles/delete', fields(f)); }
export async function saveVehicleEntry(f: FormData) { return post('vehicles/entries', fields(f)); }
export async function deleteVehicleEntry(f: FormData) { return post('vehicles/entries/delete', fields(f)); }
export async function saveFare(f: FormData) { return post('fares', fields(f)); }
export async function deleteFare(f: FormData) { return post('fares/delete', fields(f)); }
export async function saveLoan(f: FormData) { return post('loans', fields(f)); }
export async function deleteLoan(f: FormData) { return post('loans/delete', fields(f)); }
export async function saveLoanPerson(f: FormData) { return post('loans/person', fields(f)); }
export async function sendLoanSms(f: FormData) { return post('loans/sms', fields(f)); }
export async function savePhone(f: FormData) { return post('phones', fields(f)); }
export async function deletePhone(f: FormData) { return post('phones/delete', fields(f)); }
export async function saveWeather(f: FormData) { return post('weather', fields(f)); }
export async function savePayrollStaff(f: FormData) { return post('payroll/staff', fields(f)); }
export async function editPayroll(f: FormData) { return post('payroll/edit', fields(f)); }
export async function payPayroll(f: FormData) { return post('payroll/pay', fields(f)); }
export async function undoPayroll(f: FormData) { return post('payroll/undo', fields(f)); }
export async function undoImport() { return post('import/undo', {}); }

// The Excel file is read here, then its rows go to the backend to be saved
export type Preview = Omit<ImportResult, 'entries'> & { count: number; error?: undefined };
async function readFile(f: FormData): Promise<ImportResult | { error: string }> {
  try {
    const { status } = await call('import');
    if (status >= 400) return { error: (await ui()).tr('Only the CEO can import.') };
  } catch { return { error: await offline() }; }
  const file = f.get('file');
  if (!(file instanceof File) || !file.size) return { error: (await ui()).tr('Choose the Excel file first.') };
  if (file.size > 3.5e6) return { error: (await ui()).tr('This file is larger than 3.5 MB.') };
  try { return await parseWorkbook(await file.arrayBuffer(), await ui()); } catch (e) {
    console.error(e);
    return { error: (await ui()).tr('This file could not be read. Use the original .xlsx khata file.') };
  }
}
export async function previewImport(f: FormData): Promise<Preview | { error: string }> {
  const r = await readFile(f);
  if ('error' in r) return r;
  const { entries, ...rest } = r;
  return { ...rest, count: entries.length };
}
export async function runImport(f: FormData): Promise<Result> {
  const r = await readFile(f);
  if ('error' in r) return r;
  const { entries, bills, production, headcounts, sales } = r;
  return post('import', { entries, bills, production, headcounts, sales });
}
