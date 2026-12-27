import { Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudRainWind, CloudSnow, CloudSun, Droplets, Moon, Sun, Thermometer, Umbrella, Wind, type LucideIcon } from 'lucide-react';
import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { addDays, todayDhaka } from '@/lib/format';
import { Popup } from '@/components/Window';
import { WeatherForm, type Place } from '@/components/WeatherForm';

export const generateMetadata = async () => ({ title: (await ui()).tr('Weather') });
type Step = { date: string; time: string; temp: number; rain: number; wind: number; sky: string };
type Forecast = { at: string; now: Step & { feels: number | null; humidity: number | null }; hours: Step[]; days: { date: string; low: number; high: number; rain: number; wind: number; sky: string }[]; soon: { rain: number; from: Step | null } };

/** The symbol names of MET Norway, as a picture and a few words. */
function sky(code: string): [LucideIcon, string, string] {
  const night = code.endsWith('_night');
  if (code.includes('thunder')) return [CloudLightning, 'Thunderstorm', 'wet'];
  if (code.includes('snow') || code.includes('sleet')) return [CloudSnow, 'Snow or sleet', 'wet'];
  if (code.includes('heavyrain')) return [CloudRainWind, 'Heavy rain', 'wet'];
  if (code.includes('lightrain')) return [CloudRain, 'Light rain', 'wet'];
  if (code.includes('rain')) return [CloudRain, 'Rain', 'wet'];
  if (code.startsWith('fog')) return [CloudFog, 'Fog', ''];
  if (code.startsWith('clearsky')) return night ? [Moon, 'Clear sky', ''] : [Sun, 'Sunny', 'sun'];
  if (code.startsWith('fair')) return night ? [CloudMoon, 'Mostly clear', ''] : [CloudSun, 'Mostly sunny', 'sun'];
  if (code.startsWith('partlycloudy')) return [night ? CloudMoon : CloudSun, 'Partly cloudy', ''];
  return [Cloud, 'Cloudy', ''];
}

export default async function Weather() {
  const { tr, num, digits, day, time, lang } = await ui();
  const ceo = (await requireUser()).role === 'ceo';
  const { place, places, forecast: f } = await get<{ place: Place | null; places: Place[]; forecast: Forecast | null }>('weather');
  const today = todayDhaka(), week = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'long', timeZone: 'UTC' });
  const name = (d: string) => (d === today ? tr('Today') : d === addDays(today, 1) ? tr('Tomorrow') : week.format(new Date(`${d}T00:00:00Z`)));
  const clock = (t: string) => time(`${today}T${t}:00+06:00`), deg = (n: number) => `${num(n)}°`, mm = (n: number) => tr('{n} mm', { n: num(n) });
  const now = f && sky(f.now.sky), Now = now?.[0], rain = f?.soon.from;
  return (
    <div className="stack">
      <div className="head"><div><h1>{tr('Weather')}</h1><p>{place ? (lang === 'bn' ? place.bn : place.name) : tr('The forecast for your brick field.')}</p></div>{ceo && place && <Popup label={tr('Change district')} look="btn quiet"><WeatherForm places={places} place={place.id} /></Popup>}</div>
      {!place && <section className="sheet firstplace"><h2>{ceo ? tr('Where is the brick field?') : tr('The weather is not switched on yet')}</h2>{ceo ? <WeatherForm places={places} first /> : <p className="muted">{tr('The CEO has to choose the district first.')}</p>}</section>}
      {place && !f && <section className="sheet empty"><p>{tr('The weather service does not answer now. Try again in a few minutes.')}</p></section>}
      {f && now && Now && <>
        <section className={`skynow ${now[2]}`}><Now size={84} strokeWidth={1.5} aria-hidden /><div className="big"><strong>{deg(f.now.temp)}</strong><b>{tr(now[1])}</b></div>
          <dl><div><dt><Thermometer size={17} aria-hidden />{f.now.feels !== null ? tr('Feels like') : tr('Today')}</dt><dd>{f.now.feels !== null ? deg(f.now.feels) : `${deg(f.days[0].low)} – ${deg(f.days[0].high)}`}</dd></div>{f.now.humidity !== null && <div><dt><Droplets size={17} aria-hidden />{tr('Humidity')}</dt><dd>{num(f.now.humidity)}%</dd></div>}<div><dt><Wind size={17} aria-hidden />{tr('Wind')}</dt><dd>{tr('{n} km/h', { n: num(f.now.wind) })}</dd></div><div><dt><Umbrella size={17} aria-hidden />{tr('Rain today')}</dt><dd>{mm(f.days[0].date === today ? f.days[0].rain : 0)}</dd></div></dl></section>
        {rain && f.soon.rain >= 1 ? <p className="msg err rainnote"><CloudRain size={22} aria-hidden /><span><b>{tr('Rain is expected: {d}, from about {t}.', { d: name(rain.date), t: clock(rain.time) })}</b> {tr('About {n} mm in the next two days. Keep the raw bricks covered.', { n: num(f.soon.rain) })}</span></p>
          : <p className="msg ok rainnote"><Sun size={22} aria-hidden /><span><b>{tr('Hardly any rain is expected in the next two days.')}</b> {tr('Good for drying raw bricks.')}</span></p>}
        {f.hours.length > 0 && <section className="sheet"><h2>{tr('The next 24 hours')}</h2><ol className="hours" tabIndex={0} aria-label={tr('The next 24 hours')}>{f.hours.map((h) => { const [I, text, look] = sky(h.sky); return <li key={h.date + h.time} className={look}><small>{clock(h.time)}</small><I size={26} aria-label={tr(text)} /><b>{deg(h.temp)}</b><small className={h.rain >= 0.1 ? 'wetnum' : 'muted'}>{mm(h.rain)}</small></li>; })}</ol></section>}
        <section className="sheet"><h2>{tr('The coming days')}</h2><ul className="skydays">{f.days.map((d) => { const [I, text, look] = sky(d.sky); return <li key={d.date} className={look}><span><b>{name(d.date)}</b><small>{day(d.date)}</small></span><span className="how"><I size={28} aria-hidden />{tr(text)}</span><span className={d.rain >= 1 ? 'wetnum' : 'muted'}><Umbrella size={16} aria-hidden />{mm(d.rain)}</span><span className="muted wnd"><Wind size={16} aria-hidden />{tr('{n} km/h', { n: num(d.wind) })}</span><span className="temps"><b>{deg(d.high)}</b> <span className="muted">{deg(d.low)}</span></span></li>; })}</ul></section>
        <p className="muted small">{tr('Forecast of {t}.', { t: `${day(f.at.slice(0, 10))}, ${clock(f.at.slice(11))}` })}{' '}{tr('Data from MET Norway, summed up by day here.')}{' '}<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">{tr('Licence')} CC BY {digits('4.0')}</a></p></>}
    </div>
  );
}
