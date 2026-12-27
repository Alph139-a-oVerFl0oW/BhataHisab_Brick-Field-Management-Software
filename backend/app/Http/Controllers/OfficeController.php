<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use App\Support\Weather;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** The phone book and the weather. */
class OfficeController extends Controller
{
    /** Numbers saved here, and those of people who are already in the khata. */
    public function phones()
    {
        return [
            'saved' => Khata::rows('select id, name, place, job, phone from phones order by name'),
            'people' => Khata::rows("select id, name, place, type, phone from parties where active = 1 and coalesce(phone, '') <> '' order by name"),
        ];
    }

    public function savePhone(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $row = ['name' => $in->need('name', 'a name'), 'phone' => $in->need('phone', 'the phone number', 30), 'place' => $in->opt('place'), 'job' => $in->opt('job', 80), 'updated_at' => now()];
        if (! preg_match('/\p{Nd}{3}/u', preg_replace('/[\s+()-]/', '', $row['phone']))) {
            throw new Problem('Check the phone number.');
        }
        return Khata::save(function () use ($id, $row) {
            $old = $id ? Khata::find('phones', $id, 'Already deleted.') : null;
            $id ? DB::table('phones')->where('id', $id)->update($row) : DB::table('phones')->insert($row + ['created_by' => auth()->id(), 'created_at' => now()]);
            Khata::log($id ? 'changed' : 'added', 'phone number', $row['name'], $old);
            return Khata::ok(':name saved.', ['name' => $row['name']]);
        });
    }

    public function deletePhone(Request $r)
    {
        return Khata::save(function () use ($r) {
            $p = Khata::find('phones', (new Input($r))->id(), 'Already deleted.');
            DB::table('phones')->where('id', $p->id)->delete();
            Khata::log('deleted', 'phone number', $p->name, $p);
            return Khata::ok('Deleted.');
        });
    }

    public function weather(Request $r)
    {
        $place = Weather::place();
        $d = $place ? config("districts.$place") : null;
        return [
            'place' => $d ? ['id' => $place, 'name' => $d[0], 'bn' => $d[1]] : null,
            'places' => $r->user()->role === 'ceo' ? array_map(fn ($k, $x) => ['id' => $k, 'name' => $x[0], 'bn' => $x[1]], array_keys(config('districts')), array_values(config('districts'))) : [],
            'forecast' => $place ? (Weather::forecast($place) ?: null) : null,
        ];
    }

    /** The weather service wants its terms accepted by the person in charge, so only the CEO can switch it on. */
    public function saveWeather(Request $r)
    {
        $in = new Input($r);
        $place = $in->str('place', 40);
        if (! preg_match('/^[a-z-]+$/', $place) || ! $d = config("districts.$place")) {
            throw new Problem('Choose the district.');
        }
        if (! Weather::place() && $in->str('agree') !== 'on') {
            throw new Problem('Read the terms of the weather service and accept them first.');
        }
        return Khata::save(function () use ($r, $place, $d) {
            if (! Weather::place()) {
                DB::table('settings')->updateOrInsert(['key' => 'weather_agreed'], ['value' => $r->user()->id.' '.now()->toDateTimeString()]);
                Khata::log('changed', 'settings', 'Weather: terms of MET Norway accepted');
            }
            DB::table('settings')->updateOrInsert(['key' => 'weather_place'], ['value' => $place]);
            Khata::log('changed', 'settings', "Weather: $d[0]");
            return Khata::ok('Saved.');
        });
    }
}
