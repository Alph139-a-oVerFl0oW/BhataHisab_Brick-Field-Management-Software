<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** What each of the field's own vehicles earns and costs, and the usual fare to each place. This khata is separate from the cash book. */
class VehicleController extends Controller
{
    private const KINDS = ['income', 'expense', 'took', 'gave'];

    /** "Dhaka Metro 11-24", "dhaka metro 1124" and "Dhaka.Metro 11 24" are the same vehicle. */
    private static function plain(string $col): string
    {
        return "replace(replace(replace(lower($col), ' ', ''), '.', ''), '-', '')";
    }

    /** Everything written by hand, and the fares of deliveries made with one of these vehicles. */
    private static function lines(): string
    {
        return "(select e.id, e.vehicle_id, e.date, e.kind, e.amount, e.details, null as sale_id, null as no, null as delivery_id, e.created_at as at, e.created_by from vehicle_entries e
            union all select null, v.id, d.date, 'income', d.fare, coalesce(d.address, s.address), d.sale_id, s.no, d.id, d.created_at, d.created_by from deliveries d join sales s on s.id = d.sale_id
            join vehicles v on ".self::plain('v.name').' = '.self::plain('d.vehicle').' where d.fare > 0) x';
    }

    public function index(Request $r)
    {
        $in = new Input($r);
        $day = fn (string $k) => Input::isDate($r->query($k)) ? $r->query($k) : null;
        [$from, $to, $id] = [$day('from'), $day('to'), $in->id('vehicle')];
        $where = ($from ? ' and x.date >= ?' : '').($to ? ' and x.date <= ?' : '');
        $p = array_values(array_filter([$from, $to]));
        $lines = self::lines();
        $sum = fn (string $k) => "coalesce(sum(case when x.kind = '$k' then x.amount else 0 end), 0)";
        $total = Khata::one("select {$sum('income')} as income, {$sum('expense')} as expense, {$sum('took')} as took, {$sum('gave')} as gave from $lines where 1=1$where", $p);
        return [
            'total' => $total,
            // What must be in the vehicle cash at the end of the last day shown
            'balance' => Khata::value("select {$sum('income')} - {$sum('expense')} - {$sum('took')} + {$sum('gave')} as v from $lines where 1=1".($to ? ' and x.date <= ?' : ''), $to ? [$to] : []),
            'vehicles' => Khata::rows("select v.id, v.name, v.driver, v.phone, v.active, {$sum('income')} as income, {$sum('expense')} as expense, coalesce(sum(x.kind = 'income'), 0) as trips from vehicles v left join $lines on x.vehicle_id = v.id$where group by v.id, v.name, v.driver, v.phone, v.active order by v.active desc, v.name", $p),
            'rows' => Khata::rows("select x.id, x.vehicle_id, x.date, x.kind, x.amount, x.details, x.sale_id, x.no, x.delivery_id, x.at, v.name as vehicle, u.name as `by` from $lines left join vehicles v on v.id = x.vehicle_id left join users u on u.id = x.created_by
                where 1=1$where".($id ? ' and x.vehicle_id = ?' : '').' order by x.date desc, x.at desc limit 500', $id ? [...$p, $id] : $p),
        ];
    }

    public function save(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $row = ['name' => $in->need('name', 'the name or number of the vehicle', 60), 'driver' => $in->opt('driver', 120), 'phone' => $in->opt('phone', 30), 'updated_at' => now()] + ($id ? ['active' => $in->str('active') === 'on'] : []);
        return Khata::save(function () use ($id, $row) {
            $old = $id ? Khata::find('vehicles', $id, 'Already deleted.') : null;
            if (DB::table('vehicles')->whereRaw(self::plain('name').' = '.self::plain('?'), [$row['name']])->when($id, fn ($q) => $q->where('id', '!=', $id))->exists()) {
                throw new Problem(':name is already in the list.', ['name' => $row['name']]);
            }
            if ($old && $old->name !== $row['name']) { // its deliveries stay with it
                DB::table('deliveries')->whereRaw(self::plain('vehicle').' = '.self::plain('?'), [$old->name])->update(['vehicle' => $row['name']]);
            }
            $id ? DB::table('vehicles')->where('id', $id)->update($row) : DB::table('vehicles')->insert($row + ['created_by' => auth()->id(), 'created_at' => now()]);
            Khata::log($id ? 'changed' : 'added', 'vehicle', $row['name'], $old);
            return Khata::ok(':name saved.', ['name' => $row['name']]);
        });
    }

    public function delete(Request $r)
    {
        return Khata::save(function () use ($r) {
            $v = Khata::find('vehicles', (new Input($r))->id(), 'Already deleted.');
            if (DB::table('vehicle_entries')->where('vehicle_id', $v->id)->exists()) {
                throw new Problem(':name has income or costs. Switch it off with Edit instead, so its khata stays.', ['name' => $v->name]);
            }
            DB::table('vehicles')->where('id', $v->id)->delete();
            Khata::log('deleted', 'vehicle', $v->name, $v);
            return Khata::ok('Deleted.');
        });
    }

    public function saveEntry(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $kind = $in->str('kind');
        if (! in_array($kind, self::KINDS, true)) {
            throw new Problem('Choose what happened.');
        }
        $row = ['date' => $in->date(), 'kind' => $kind, 'amount' => $in->amount(), 'details' => $in->opt('details'), 'vehicle_id' => null];
        return Khata::save(function () use ($in, $id, $kind, $row) {
            $old = $id ? Khata::find('vehicle_entries', $id, 'Already deleted.') : null;
            $name = '';
            if ($kind === 'income' || $kind === 'expense') {
                $v = Khata::find('vehicles', $in->id('vehicle_id'), 'Choose the vehicle.');
                [$row['vehicle_id'], $name] = [$v->id, "$v->name: "];
            }
            $id ? DB::table('vehicle_entries')->where('id', $id)->update($row + ['updated_at' => now()]) : DB::table('vehicle_entries')->insert(Khata::stamp($row));
            Khata::log($id ? 'changed' : 'added', 'vehicle', $name."$kind ".Khata::num($row['amount']), $old);
            return Khata::ok('Saved.');
        });
    }

    public function deleteEntry(Request $r)
    {
        return Khata::save(function () use ($r) {
            $e = Khata::find('vehicle_entries', (new Input($r))->id(), 'Already deleted.');
            DB::table('vehicle_entries')->where('id', $e->id)->delete();
            Khata::log('deleted', 'vehicle', "$e->kind ".Khata::num($e->amount), $e);
            return Khata::ok('Deleted.');
        });
    }

    // ---- the usual fare to each place

    /** Places with a fare, and addresses from the challans that have none yet. */
    public function fares()
    {
        return ['rows' => [
            ...Khata::rows('select id, place, area, fare from fares order by place'),
            ...Khata::rows("select null as id, trim(s.address) as place, max(s.area) as area, 0 as fare from sales s where trim(coalesce(s.address, '')) <> '' and char_length(s.address) <= 160 and not exists (select 1 from fares f where f.place = trim(s.address)) group by trim(s.address) order by place limit 1000"),
        ]];
    }

    public function saveFare(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $row = ['place' => $in->need('place', 'the place', 160), 'area' => $in->opt('area', 80), 'fare' => $in->amount('fare', 'Vehicle fare'), 'updated_at' => now()];
        return Khata::save(function () use ($id, $row) {
            $old = $id ? Khata::find('fares', $id, 'Already deleted.') : null;
            if (DB::table('fares')->where('place', $row['place'])->when($id, fn ($q) => $q->where('id', '!=', $id))->exists()) {
                throw new Problem(':name is already in the list.', ['name' => $row['place']]);
            }
            $id ? DB::table('fares')->where('id', $id)->update($row) : DB::table('fares')->insert($row + ['created_by' => auth()->id(), 'created_at' => now()]);
            Khata::log($id ? 'changed' : 'added', 'fare', "{$row['place']}: ".Khata::num($row['fare']), $old);
            return Khata::ok(':name saved.', ['name' => $row['place']]);
        });
    }

    public function deleteFare(Request $r)
    {
        return Khata::save(function () use ($r) {
            $f = Khata::find('fares', (new Input($r))->id(), 'Already deleted.');
            DB::table('fares')->where('id', $f->id)->delete();
            Khata::log('deleted', 'fare', $f->place, $f);
            return Khata::ok('Deleted.');
        });
    }

    /** Adds the usual fare to challans that wait for delivery. The longest place that is part of the address wins. */
    public static function withFare(array $rows): array
    {
        $fares = Khata::rows('select place, fare from fares order by char_length(place) desc');
        return array_map(function ($x) use ($fares) {
            foreach ($fares as $f) {
                if (mb_stripos($x['address'] ?? '', $f['place']) !== false || mb_strtolower($x['area'] ?? '') === mb_strtolower($f['place'])) {
                    return $x + ['usual_fare' => $f['fare']];
                }
            }
            return $x;
        }, $rows);
    }
}
