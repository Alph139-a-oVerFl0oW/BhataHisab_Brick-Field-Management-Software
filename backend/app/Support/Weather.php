<?php

namespace App\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/** The forecast of MET Norway for one district. Free also for a business; its terms ask for a name on every request and for keeping the answer until it expires. */
class Weather
{
    /** The district the CEO chose, after accepting the terms of the weather service. Nothing is fetched before that. */
    public static function place(): ?string
    {
        $s = DB::table('settings')->whereIn('key', ['weather_place', 'weather_agreed'])->pluck('value', 'key');
        return ($s['weather_agreed'] ?? '') !== '' && config('districts.'.($s['weather_place'] ?? '')) ? $s['weather_place'] : null;
    }

    public static function forecast(string $place): ?array
    {
        $kept = cache()->get("weather:$place");
        if (! $kept || $kept['until'] < time()) {
            $kept = self::fetch($place, $kept) ?? $kept;
        }
        // An old forecast is better than none, but not after a day
        return $kept && $kept['steps'] && $kept['at'] > time() - 86400 ? self::sum($kept) : null;
    }

    private static function fetch(string $place, ?array $kept): ?array
    {
        if (cache()->get("weather-wait:$place")) {
            return null;
        }
        [, , $lat, $lon] = config("districts.$place");
        try {
            $res = Http::withHeaders(array_filter(['User-Agent' => config('brickfield.weather_agent'), 'If-Modified-Since' => $kept['modified'] ?? null]))->timeout(12)->get(config('brickfield.weather_url'), ['lat' => $lat, 'lon' => $lon]);
            $new = match (true) {
                $res->status() === 304 && (bool) $kept => $kept,
                $res->ok() => ['steps' => self::steps($res->json('properties.timeseries') ?? []), 'modified' => $res->header('Last-Modified') ?: null],
                default => null,
            };
        } catch (\Throwable) {
            $new = null;
        }
        if (! $new || ! $new['steps']) {
            cache()->put("weather-wait:$place", 1, 600); // do not ask again and again while it does not answer
            return null;
        }
        $new = ['at' => time(), 'until' => max(time() + 1800, strtotime($res->header('Expires') ?: 'now') + random_int(5, 90))] + $new;
        cache()->put("weather:$place", $new, 172800);
        return $new;
    }

    /** Keeps only what the page shows. Rain belongs to the hour or the six hours after each time. */
    private static function steps(array $series): array
    {
        $out = [];
        foreach ($series as $i => $x) {
            $at = strtotime($x['time'] ?? '');
            $now = $x['data']['instant']['details'] ?? [];
            $gap = isset($series[$i + 1]) ? (strtotime($series[$i + 1]['time']) - $at) / 3600 : 6;
            $next = $gap <= 1 ? ($x['data']['next_1_hours'] ?? null) : ($x['data']['next_6_hours'] ?? null);
            if (! $at || ! isset($now['air_temperature']) || ! $next) {
                continue;
            }
            $out[] = ['at' => $at, 'span' => $gap <= 1 ? 1 : 6, 'temp' => $now['air_temperature'], 'feels' => $now['apparent_air_temperature'] ?? null, 'humidity' => $now['relative_humidity'] ?? null,
                'wind' => ($now['wind_speed'] ?? 0) * 3.6, 'rain' => $next['details']['precipitation_amount'] ?? 0, 'sky' => $next['summary']['symbol_code'] ?? 'cloudy',
                'low' => $next['details']['air_temperature_min'] ?? $now['air_temperature'], 'high' => $next['details']['air_temperature_max'] ?? $now['air_temperature']];
        }
        return $out;
    }

    private static function sum(array $kept): array
    {
        $steps = array_values(array_filter($kept['steps'], fn ($s) => $s['at'] + $s['span'] * 3600 > time()));
        if (! $steps) {
            return [];
        }
        $clock = fn (int $t) => Carbon::createFromTimestamp($t, 'Asia/Dhaka');
        $days = [];
        foreach ($steps as $s) {
            $days[$clock($s['at'])->toDateString()][] = $s;
        }
        $list = [];
        foreach ($days as $date => $d) {
            if ($date !== array_key_first($days) && array_sum(array_column($d, 'span')) < 18) {
                continue; // the forecast ends within this day
            }
            $rain = array_sum(array_column($d, 'rain'));
            usort($d, $rain >= 1 ? fn ($a, $b) => $b['rain'] / $b['span'] <=> $a['rain'] / $a['span'] : fn ($a, $b) => abs($clock($a['at'])->hour - 12) <=> abs($clock($b['at'])->hour - 12));
            $list[] = ['date' => $date, 'low' => round(min(array_column($d, 'low'))), 'high' => round(max(array_column($d, 'high'))), 'rain' => round($rain, 1), 'wind' => round(max(array_column($d, 'wind'))), 'sky' => $d[0]['sky']];
        }
        $soon = array_filter($steps, fn ($s) => $s['at'] < time() + 48 * 3600);
        $wet = array_values(array_filter($soon, fn ($s) => $s['rain'] >= 0.2));
        $row = fn ($s) => ['date' => $clock($s['at'])->toDateString(), 'time' => $clock($s['at'])->format('H:i'), 'temp' => round($s['temp']), 'rain' => round($s['rain'], 1), 'wind' => round($s['wind']), 'sky' => $s['sky']];
        return [
            'at' => $clock($kept['at'])->format('Y-m-d H:i'),
            'now' => $row($steps[0]) + ['feels' => $steps[0]['feels'] === null ? null : round($steps[0]['feels']), 'humidity' => $steps[0]['humidity'] === null ? null : round($steps[0]['humidity'])],
            'hours' => array_map($row, array_slice(array_filter($steps, fn ($s) => $s['span'] === 1), 0, 24)),
            'days' => $list,
            'soon' => ['rain' => round(array_sum(array_column($soon, 'rain')), 1), 'from' => $wet ? $row($wet[0]) : null],
        ];
    }
}
