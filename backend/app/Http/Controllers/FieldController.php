<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Work in the field: kiln rounds, deliveries and raw materials. Nothing here shows money. */
class FieldController extends Controller
{
    public function rounds()
    {
        $span = Khata::span();
        $made = Khata::rows("select coalesce(round_id,0) as round_id, stage, coalesce(brick_type,'Not graded') as t, sum(qty) as n from production
            where date between ? and ? and stage in ('loaded','unloaded','ready_damaged') group by coalesce(round_id,0), stage, coalesce(brick_type,'Not graded')", $span);
        $used = Khata::rows("select u.round_id, m.name, m.unit, sum(u.qty) as n from material_moves u join materials m on m.id = u.material_id where u.kind='used' and u.round_id is not null group by u.round_id, m.name, m.unit");
        $rounds = Khata::rows('select id, name, start_date, end_date, note from rounds where (start_date between ? and ?) or id in (select round_id from production where round_id is not null and date between ? and ?) order by start_date, id', [...$span, ...$span]);
        $rounds[] = ['id' => 0, 'name' => null, 'start_date' => null, 'end_date' => null, 'note' => null];
        $out = [];
        foreach ($rounds as $x) {
            $mine = array_filter($made, fn ($p) => $p['round_id'] === $x['id']);
            if (! $x['id'] && ! $mine) {
                continue;
            }
            $sum = fn ($s) => array_sum(array_column(array_filter($mine, fn ($p) => $p['stage'] === $s), 'n'));
            $out[] = $x + ['loaded' => $sum('loaded'), 'unloaded' => $sum('unloaded'), 'broken' => $sum('ready_damaged'),
                'types' => (object) array_column(array_filter($mine, fn ($p) => $p['stage'] === 'unloaded'), 'n', 't'),
                'used' => array_values(array_filter($used, fn ($u) => $u['round_id'] === $x['id']))];
        }
        return ['rows' => $out];
    }

    public function saveRound(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $row = ['name' => $in->need('name', 'the round name', 60), 'start_date' => $in->date('start_date'), 'end_date' => $in->str('end_date') === '' ? null : $in->date('end_date'), 'note' => $in->opt('note'), 'updated_at' => now()];
        if ($row['end_date'] && $row['end_date'] < $row['start_date']) {
            throw new Problem('The round must end after it starts.');
        }
        return Khata::save(function () use ($id, $row) {
            $id ? DB::table('rounds')->where('id', $id)->update($row) : DB::table('rounds')->insert($row + ['created_at' => now()]);
            Khata::log($id ? 'changed' : 'added', 'round', $row['name']);
            return Khata::ok('Round saved.');
        });
    }

    public function deleteRound(Request $r)
    {
        return Khata::save(function () use ($r) {
            $x = Khata::find('rounds', (new Input($r))->id(), 'Already deleted.');
            DB::table('rounds')->where('id', $x->id)->delete();
            Khata::log('deleted', 'round', $x->name, $x);
            return Khata::ok('Deleted.');
        });
    }

    // ---- deliveries

    public static function deliveries(string $where, array $p): array
    {
        $rows = Khata::rows("select d.id, d.date, d.vehicle, d.driver, d.note, d.sale_id, s.no, s.area, s.address, c.name as customer from deliveries d join sales s on s.id = d.sale_id join parties c on c.id = s.customer_id where $where order by d.date desc, d.id desc", $p);
        $items = [];
        foreach (array_chunk(array_column($rows, 'id'), 500) as $ids) {
            foreach (Khata::rows('select delivery_id, type, qty from delivery_items where delivery_id in ('.Khata::marks($ids).')', $ids) as $i) {
                $items[$i['delivery_id']][] = ['type' => $i['type'], 'qty' => $i['qty']];
            }
        }
        return array_map(fn ($d) => $d + ['items' => $items[$d['id']] ?? []], $rows);
    }

    /** Bricks of a sale that are not delivered yet, by type. */
    public static function left(int $sale): array
    {
        $left = [];
        foreach (Khata::rows('select type as t, sum(qty) as n from sale_items where sale_id = ? group by type', [$sale]) as $x) {
            $left[$x['t']] = $x['n'];
        }
        foreach (Khata::rows('select i.type as t, sum(i.qty) as n from delivery_items i join deliveries d on d.id = i.delivery_id where d.sale_id = ? group by i.type', [$sale]) as $x) {
            $left[$x['t']] = ($left[$x['t']] ?? 0) - $x['n'];
        }
        return $left;
    }

    public static function deliver(int $sale, string $date, array $items, ?string $vehicle, ?string $driver = null, ?string $note = null): void
    {
        if (! $items = array_filter($items, fn ($n) => $n > 0)) {
            return;
        }
        $id = DB::table('deliveries')->insertGetId(Khata::stamp(['sale_id' => $sale, 'date' => $date, 'vehicle' => $vehicle, 'driver' => $driver, 'note' => $note]));
        foreach ($items as $type => $n) {
            DB::table('delivery_items')->insert(['delivery_id' => $id, 'type' => $type, 'qty' => $n]);
        }
    }

    public function index()
    {
        $wait = [];
        foreach (Khata::rows('select s.id, s.no, s.date, s.area, s.address, c.name as customer, c.phone from sales s join parties c on c.id = s.customer_id
            where (select sum(qty) from sale_items where sale_id = s.id) > coalesce((select sum(i.qty) from delivery_items i join deliveries d on d.id = i.delivery_id where d.sale_id = s.id),0) order by s.date, s.id') as $s) {
            $left = array_filter(self::left($s['id']), fn ($n) => $n > 0);
            $wait[] = $s + ['left' => array_map(fn ($t, $n) => ['type' => (string) $t, 'qty' => $n], array_keys($left), $left)];
        }
        return ['waiting' => $wait, 'rows' => self::deliveries('d.date between ? and ?', Khata::span())];
    }

    public function saveDelivery(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $items = [];
        foreach ($in->list('item_type') as $i => $type) {
            $n = round(Input::number((string) ($in->list('item_qty')[$i] ?? ''), 'Quantity') ?? 0);
            if ($n > 0) {
                $items[(string) $type] = ($items[(string) $type] ?? 0) + $n;
            }
        }
        if (! $items) {
            throw new Problem('Enter how many bricks were delivered.');
        }
        return Khata::save(function () use ($in, $date, $items) {
            $s = Khata::find('sales', $in->id('sale_id'), 'Sale not found.');
            $left = self::left($s->id);
            foreach ($items as $type => $n) {
                if ($n > ($left[$type] ?? 0)) {
                    throw new Problem('Only :n :name bricks are left to deliver on this challan.', ['n' => Khata::num(max(0, $left[$type] ?? 0)), 'name' => __((string) $type)]);
                }
            }
            self::deliver($s->id, $date, $items, $in->opt('vehicle', 60), $in->opt('driver', 120), $in->opt('note'));
            Khata::log('added', 'delivery', Khata::day($date).": challan $s->no, ".Khata::num(array_sum($items)).' pcs');
            return Khata::ok('Delivery saved.');
        });
    }

    public function deleteDelivery(Request $r)
    {
        return Khata::save(function () use ($r) {
            $d = Khata::find('deliveries', (new Input($r))->id(), 'Already deleted.');
            $d->items = DB::table('delivery_items')->where('delivery_id', $d->id)->get(['type', 'qty']);
            DB::table('deliveries')->where('id', $d->id)->delete();
            Khata::log('deleted', 'delivery', Khata::day($d->date), $d);
            return Khata::ok('Deleted.');
        });
    }

    // ---- raw materials

    /** Bought = purchases and cash book lines with the same category and unit. A line that only pays a bill is not counted again. */
    private static function materialStock(?int $id = null): array
    {
        $end = Khata::season()['to'];
        return array_map(function ($m) {
            $m['bought'] = round($m['v'] + $m['got'], 3);
            $m['stock'] = round($m['bought'] + $m['i'] - $m['o'], 3);
            unset($m['v'], $m['got'], $m['i'], $m['o']);
            return $m;
        }, Khata::rows("select m.id, m.name, m.unit, m.category, m.low_level,
            coalesce((select sum(qty) from bills where category = m.category and unit = m.unit and date <= ?),0) as v,
            coalesce((select sum(qty) from entries where kind='out' and category = m.category and unit = m.unit and coalesce(pay_type,'') <> 'bill' and date <= ?),0) as got,
            coalesce((select sum(qty) from material_moves where material_id = m.id and kind='added' and date <= ?),0) as i,
            coalesce((select sum(qty) from material_moves where material_id = m.id and kind in ('used','lost') and date <= ?),0) as o,
            coalesce((select sum(qty) from material_moves where material_id = m.id and kind='used' and date between ? and ?),0) as minus
            from materials m ".($id ? 'where m.id = ?' : '').' order by m.id', [$end, $end, $end, $end, ...Khata::span(), ...($id ? [$id] : [])]));
    }

    public function materials()
    {
        return [
            'materials' => self::materialStock(),
            'rounds' => Khata::rows('select id, name from rounds order by start_date desc, id desc limit 30'),
            'rows' => Khata::rows('select u.id, u.date, u.kind, u.qty, u.note, m.name, m.unit, o.name as round from material_moves u join materials m on m.id = u.material_id left join rounds o on o.id = u.round_id where u.date between ? and ? order by u.date desc, u.id desc limit 300', Khata::span()),
        ];
    }

    public function saveMove(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $kind = $in->str('kind');
        $n = $in->num('qty', 'Quantity') ?? throw new Problem('Enter :label.', ['label' => __('Quantity')]);
        if (! in_array($kind, ['used', 'lost', 'added', 'counted'], true)) {
            throw new Problem('Choose what happened.');
        }
        if ($kind !== 'counted' && $n <= 0) {
            throw new Problem(':label must be more than 0.', ['label' => __('Quantity')]);
        }
        return Khata::save(function () use ($in, $date, $kind, $n) {
            $m = Khata::find('materials', $in->id('material_id'), 'Choose a material.');
            $note = $in->opt('note');
            $round = $kind === 'counted' ? null : $in->id('round_id'); // a count is not one round's use
            if ($kind === 'counted') { // the real stock was measured, so the book is moved to match it
                $diff = round($n - self::materialStock($m->id)[0]['stock'], 3);
                if ($diff == 0) {
                    return Khata::ok('The stock already matches.');
                }
                [$kind, $n, $note] = [$diff > 0 ? 'added' : 'used', abs($diff), trim(__('Stock count').' '.$note)];
            }
            DB::table('material_moves')->insert(Khata::stamp(['date' => $date, 'material_id' => $m->id, 'kind' => $kind, 'qty' => $n, 'note' => $note,
                'round_id' => $round ? Khata::find('rounds', $round, 'That round was not found.')->id : null]));
            Khata::log('added', 'material', Khata::day($date).": $m->name, $kind ".Khata::num($n)." $m->unit");
            return Khata::ok('Stock saved.');
        });
    }

    public function deleteMove(Request $r)
    {
        return Khata::save(function () use ($r) {
            $u = Khata::find('material_moves', (new Input($r))->id(), 'Already deleted.');
            DB::table('material_moves')->where('id', $u->id)->delete();
            Khata::log('deleted', 'material', Khata::day($u->date), $u);
            return Khata::ok('Deleted.');
        });
    }

    public function saveMaterial(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $row = ['name' => $in->need('name', 'a name', 80), 'low_level' => $in->num('low_level', 'Low stock level')];
        return Khata::save(function () use ($in, $id, $row) {
            if ($id) {
                DB::table('materials')->where('id', $id)->update($row);
            } else {
                $cat = DB::table('categories')->where(['id' => $in->str('category'), 'kind' => 'out'])->value('id') ?? throw new Problem('Choose a category.');
                DB::table('materials')->insert($row + ['unit' => $in->need('unit', 'the unit', 20), 'category' => $cat]);
            }
            Khata::log($id ? 'changed' : 'added', 'material', $row['name']);
            return Khata::ok('Material saved.');
        });
    }
}
