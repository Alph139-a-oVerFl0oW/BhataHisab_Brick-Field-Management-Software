import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ui } from './ui';
import type { Kind, PartyType, Role } from './constants';

/* Every call to the PHP backend goes through this file, on the server. The browser never sees the sign-in token. */

const COOKIE = 'bh_session';
export const SEASON_COOKIE = 'bh_season';
export const backendUrl = () => (process.env.BACKEND_URL ?? '').trim().replace(/\/+$/, '').replace(/\/api$/, '');

export async function call(path: string, init: { method?: string; body?: unknown; open?: boolean } = {}) {
  if (!backendUrl()) throw new Error('BACKEND_URL is not set.');
  const jar = await cookies(), token = jar.get(COOKIE)?.value, season = jar.get(SEASON_COOKIE)?.value;
  const res = await fetch(`${backendUrl()}/api/${path}`, {
    method: init.method ?? 'GET', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(50_000),
    headers: { Accept: 'application/json', 'Accept-Language': (await ui()).lang, ...(init.body !== undefined && { 'Content-Type': 'application/json' }), ...(season && /^\d{1,9}$/.test(season) && { 'X-Season': season }), ...(token && !init.open && { Authorization: `Bearer ${token}` }) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('json')) throw new Error(`The backend answered ${res.status} without JSON for ${path}.`);
  return { status: res.status, data: await res.json() };
}

/** Reads data for a page. */
export async function get<T>(path: string, query: Record<string, string | undefined> = {}): Promise<T> {
  await connection();
  if (!backendUrl()) redirect('/setup');
  const qs = new URLSearchParams(Object.entries(query).filter((x): x is [string, string] => Boolean(x[1]))).toString();
  const { status, data } = await call(qs ? `${path}?${qs}` : path);
  if (status === 401) redirect('/login');
  if (status === 403) redirect('/');
  if (status === 404) notFound();
  if (status >= 400) throw new Error(`The backend answered ${status} for ${path}.`);
  return data as T;
}

export async function keepSession(token: string, days: number) {
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: Boolean(process.env.VERCEL), path: '/', maxAge: days * 86400 });
}
export async function dropSession() { (await cookies()).delete(COOKIE); }
export async function hasSession() { return Boolean((await cookies()).get(COOKIE)?.value); }

export type User = { id: number; name: string; username: string; role: Role };
export type Settings = { company: string; address: string; phone: string; brickTypes: string[]; smsTemplate: string };
export type Season = { id: number; name: string; from: string; to: string };
const me = cache(() => get<{ user: User; settings: Settings; season: Season; seasons: { id: number; name: string }[]; covered: boolean }>('me'));
export const getSeason = async () => { const { season, seasons, covered } = await me(); return { season, seasons, covered }; };
export const getSettings = async () => (await me()).settings;
export async function requireUser(roles?: Role[]): Promise<User> {
  const { user } = await me();
  if (roles && !roles.includes(user.role)) redirect('/');
  return user;
}

export type FormOptions = {
  today: string; areas: string[];
  categories: { id: string; name: string; kind: Kind; party_type: PartyType | null }[];
  parties: { id: number; label: string; name: string; type: PartyType; place: string | null; phone: string | null }[];
  openSales: { id: number; no: string; customer: string; due: number }[];
};
export const getFormData = cache(async (): Promise<FormOptions> => {
  const [o, { partyLabel }] = await Promise.all([get<FormOptions>('options'), ui()]);
  return { ...o, parties: o.parties.map((p) => ({ ...p, label: partyLabel(p) })) };
});

export type Entry = {
  id: number; date: string; kind: Kind; account: string; category: string; category_name: string; party_id: number | null; party_name: string | null; party_type: PartyType | null;
  particulars: string; amount: number; pay_type: string | null; qty: number | null; unit: string | null; sale_id: number | null; sale_no: string | null; note: string | null; source: string | null;
};
export type Stock = { made: number; raw: number; kiln: number; ready: number; delivered: number; waiting: number; types: { type: string; unloaded: number; broken: number; delivered: number; waiting: number; ready: number }[] };
