'use client';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { saveWeather } from '@/app/actions';

export type Place = { id: string; name: string; bn: string };
/** The district. The first time the CEO also accepts the terms of the weather service. */
export function WeatherForm({ places, place, first }: { places: Place[]; place?: string; first?: boolean }) {
  const { tr, lang } = useUi();
  const list = lang === 'bn' ? [...places].sort((a, b) => a.bn.localeCompare(b.bn, 'bn')) : places;
  return <ActionForm action={saveWeather} submit={first ? tr('Show the weather') : tr('Save')}><div className="fields">
    <label className="wide">{tr('District of the brick field')}<select name="place" required defaultValue={place ?? ''}><option value="">{tr('Choose the district')}</option>{list.map((p) => <option key={p.id} value={p.id}>{lang === 'bn' ? p.bn : p.name}</option>)}</select></label>
    {first && <><p className="wide small muted">{tr('The forecast comes from MET Norway, the Norwegian weather office. It is free, also for a business.')}{' '}<a href="https://docs.api.met.no/doc/TermsOfService" target="_blank" rel="noreferrer">{tr('Read the terms')}</a></p>
      <label className="check wide"><input type="checkbox" name="agree" required />{tr('I have read the terms and accept them')}</label></>}
  </div></ActionForm>;
}
