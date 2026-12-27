'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { saveFare, saveVehicle, saveVehicleEntry } from '@/app/actions';

export type Vehicle = { id: number; name: string; driver: string | null; phone: string | null; active: number | boolean };
export type VehicleEntry = { id: number | null; vehicle_id: number | null; date: string; kind: string; amount: number; details: string | null };
export const VEHICLE_KINDS: Record<string, string> = { income: 'Income', expense: 'Cost', took: 'Owner took money', gave: 'Owner gave money' };

export function VehicleForm({ row }: { row?: Vehicle }) {
  const { tr } = useUi();
  return <ActionForm action={saveVehicle} submit={row ? tr('Save changes') : tr('Save vehicle')}><div className="fields">
    {row && <input type="hidden" name="id" value={row.id} />}
    <label className="wide">{tr('Name or number of the vehicle')}<input name="name" required maxLength={60} autoComplete="off" defaultValue={row?.name} placeholder={tr('for example: Dhaka Metro 11-2345')} /></label>
    <label>{tr('Driver')}<input name="driver" maxLength={120} autoComplete="off" defaultValue={row?.driver ?? ''} /></label>
    <label>{tr('Driver’s phone')}<input name="phone" type="tel" maxLength={30} autoComplete="off" defaultValue={row?.phone ?? ''} /></label>
    {row && <label className="check wide"><input type="checkbox" name="active" defaultChecked={Boolean(row.active)} />{tr('Still in use')}</label>}
  </div></ActionForm>;
}

/** Money a vehicle brought in or cost, or money the owner took out or put in. */
export function VehicleEntryForm({ row, vehicles, vehicle, kind = 'income', today }: { row?: VehicleEntry; vehicles: Vehicle[]; vehicle?: number; kind?: string; today: string }) {
  const { tr } = useUi();
  return <ActionForm action={saveVehicleEntry} submit={row ? tr('Save changes') : tr('Save')} clear={!row}><EntryFields row={row} vehicles={vehicles} vehicle={vehicle} kind={kind} today={today} /></ActionForm>;
}
function EntryFields({ row, vehicles, vehicle, kind: first, today }: { row?: VehicleEntry; vehicles: Vehicle[]; vehicle?: number; kind: string; today: string }) {
  const { tr } = useUi();
  const [kind, setKind] = useState(row?.kind ?? first), own = kind === 'took' || kind === 'gave', chosen = row?.vehicle_id ?? vehicle;
  return (
    <div className="fields">
      {row?.id && <input type="hidden" name="id" value={row.id} />}
      <label className={own ? 'wide' : ''}>{tr('What happened?')}<select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(VEHICLE_KINDS).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</select></label>
      {!own && <label>{tr('Vehicle')}<select name="vehicle_id" required defaultValue={chosen ?? ''}><option value="">{tr('Choose the vehicle')}</option>{vehicles.filter((v) => v.active || v.id === chosen).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}
      <label>{tr('Amount')}<input name="amount" inputMode="decimal" required autoComplete="off" defaultValue={row?.amount} /></label>
      <label>{tr('Date')}<input type="date" name="date" required defaultValue={row?.date ?? today} /></label>
      <label className="wide">{tr('Details')}<input name="details" maxLength={300} autoComplete="off" defaultValue={row?.details ?? ''} placeholder={kind === 'expense' ? tr('for example: oil, driver, repair') : kind === 'income' ? tr('for example: trip to Birampur') : ''} /></label>
    </div>
  );
}

export function FareForm({ row }: { row?: { id: number | null; place: string; area: string | null; fare: number } }) {
  const { tr } = useUi();
  return <ActionForm action={saveFare} submit={tr('Save fare')}><div className="fields">
    {row?.id && <input type="hidden" name="id" value={row.id} />}
    <label className="wide">{tr('Address')}<input name="place" required maxLength={160} autoComplete="off" defaultValue={row?.place} placeholder={tr('Village, bazar or address')} /></label>
    <label>{tr('Area')}<input name="area" maxLength={80} autoComplete="off" defaultValue={row?.area ?? ''} /></label>
    <label>{tr('Vehicle fare')}<input name="fare" inputMode="decimal" required autoComplete="off" defaultValue={row?.fare || ''} /></label>
  </div></ActionForm>;
}
