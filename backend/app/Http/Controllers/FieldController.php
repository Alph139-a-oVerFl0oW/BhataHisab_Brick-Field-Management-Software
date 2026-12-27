<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use App\Support\Sms;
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
        $rows = Khata::rows("select d.id, d.date, d.vehicle, d.driver, d.driver_phone, d.fare, d.note, d.sale_id, d.created_at as at, s.no, s.date as sale_date, s.area, coalesce(d.address, s.address) as address, c.name as customer, c.phone from deliveries d join sales s on s.id = d.sale_id join parties c on c.id = s.customer_id where $where order by d.date desc, d.id desc", $p);
        $items = [];
        foreach (array_chunk(array_column($rows, 'id'), 500) as $ids) {
            foreach (Khata::rows('select delivery_id, type, qty from delivery_items where delivery_id in ('.Khata::marks($ids).')', $ids) as $i) {
                $items[$i['delivery_id']][] = ['type' => $i['type'], 'qty' => $i['qty']];
            }
        }
        $money = auth()->user()->role !== 'employee';
        return array_map(fn ($d) => ['fare' => $money ? $d['fare'] : null] + $d + ['items' => $items[$d['id']] ?? []], $rows);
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

    public static function deliver(int $sale, string $date, array $items, ?string $vehicle, ?string $driver = null, ?string $note = null, array $more = []): ?int
    {
        if (! $items = array_filter($items, fn ($n) => $n > 0)) {
            return null;
        }
        $id = DB::table('deliveries')->insertGetId(Khata::stamp(['sale_id' => $sale, 'date' => $date, 'vehicle' => $vehicle, 'driver' => $driver, 'note' => $note] + $more));
        foreach ($items as $type => $n) {
            DB::table('delivery_items')->insert(['delivery_id' => $id, 'type' => $type, 'qty' => $n]);
        }
        return $id;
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

    /** What was delivered between two days, and what each challan still has left. */
    public function delivered(Request $r)
    {
        $from = Input::isDate($r->query('from')) ? $r->query('from') : today()->toDateString();
        $to = Input::isDate($r->query('to')) ? $r->query('to') : $from;
        $rows = self::deliveries('d.date between ? and ?', [$from, $to]);
        $sales = array_values(array_unique(array_column($rows, 'sale_id')));
        $left = $sales ? array_column(Khata::rows('select s.id, '.Khata::SALE_QTY.' as qty, '.Khata::SALE_GONE.' as delivered from sales s where s.id in ('.Khata::marks($sales).')', $sales), null, 'id') : [];
        return ['from' => $from, 'to' => $to, 'rows' => array_map(fn ($d) => $d + ['bought' => $left[$d['sale_id']]['qty'], 'left' => $left[$d['sale_id']]['qty'] - $left[$d['sale_id']]['delivered']], $rows)];
    }

    /** Challans with bricks still to deliver. Money is shown to the office only. */
    public function pending(Request $r)
    {
        $in = new Input($r);
        $money = $r->user()->role !== 'employee';
        [$where, $p] = [Khata::SALE_QTY.' > '.Khata::SALE_GONE, []];
        foreach ([['s.date >= ?', 'from'], ['s.date <= ?', 'to'], ['s.deliver_on <= ?', 'by'], ['s.id = ?', 'sale']] as [$sql, $k]) {
            $v = $k === 'sale' ? $in->id('sale') : (Input::isDate($r->query($k)) ? $r->query($k) : null);
            if ($v) {
                $where .= " and $sql";
                $p[] = $v;
            }
        }
        if (($q = $in->str('q', 80)) !== '') {
            $where .= ' and (s.no like ? or c.name like ? or c.phone like ? or s.address like ? or s.area like ?)';
            array_push($p, ...array_fill(0, 5, '%'.addcslashes($q, '%_\\').'%'));
        }
        $rows = Khata::rows('select s.id, s.no, s.date, s.area, s.address, s.note, s.deliver_on, c.name as customer, c.phone, '.($money ? 's.total - '.Khata::SALE_PAID : 'null')." as due from sales s join parties c on c.id = s.customer_id where $where order by coalesce(s.deliver_on, '9999-12-31'), s.date, s.id limit 1000", $p);
        $rows = $money ? VehicleController::withFare($rows) : $rows;
        $types = [];
        foreach (array_chunk(array_column($rows, 'id'), 500) as $ids) {
            $m = Khata::marks($ids);
            foreach (Khata::rows("select x.sale_id, x.type, sum(x.qty) as qty, sum(x.gone) as delivered from (select sale_id, type, qty, 0 as gone from sale_items where sale_id in ($m)
                union all select d.sale_id, i.type, 0, i.qty from delivery_items i join deliveries d on d.id = i.delivery_id where d.sale_id in ($m)) x group by x.sale_id, x.type", [...$ids, ...$ids]) as $t) {
                $types[$t['sale_id']][] = ['type' => $t['type'], 'qty' => $t['qty'], 'delivered' => $t['delivered'], 'left' => $t['qty'] - $t['delivered']];
            }
        }
        return ['today' => today()->toDateString(), 'smsReady' => Sms::ready(), 'rows' => array_map(fn ($s) => $s + ['types' => $types[$s['id']] ?? []], $rows)];
    }

    public function showDelivery(int $id)
    {
        $d = self::deliveries('d.id = ?', [$id])[0] ?? abort(404);
        return ['delivery' => $d + ['left' => array_filter(self::left($d['sale_id']), fn ($n) => $n > 0)], 'mobile' => Sms::mobile($d['phone']), 'message' => self::message($d)];
    }

    private static function message(array $d): string
    {
        $left = array_sum(array_filter(self::left($d['sale_id']), fn ($n) => $n > 0));
        return Sms::text('delivery', ['name' => $d['customer'], 'qty' => Khata::num(array_sum(array_column($d['items'], 'qty'))), 'no' => $d['no'], 'left' => Khata::num($left), 'date' => date('d-m-Y', strtotime($d['date']))]);
    }

    public function planDelivery(Request $r)
    {
        $in = new Input($r);
        $on = $in->str('deliver_on') === '' ? null : $in->date('deliver_on');
        return Khata::save(function () use ($in, $on) {
            $s = Khata::find('sales', $in->id('sale_id'), 'Sale not found.');
            DB::table('sales')->where('id', $s->id)->update(['deliver_on' => $on, 'updated_at' => now()]);
            Khata::log('changed', 'delivery date', "Challan $s->no".($on ? ', '.Khata::day($on) : ''));
            return Khata::ok('Saved.');
        });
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
        $office = $r->user()->role !== 'employee';
        $next = $in->str('deliver_on') === '' ? null : $in->date('deliver_on');
        $fare = $office ? (round($in->num('fare', 'Vehicle fare') ?? 0, 2) ?: null) : null;
        $payFare = $fare && $in->str('fare_paid') === 'on';
        $answer = DB::transaction(function () use ($r, $in, $date, $items, $next, $fare, $payFare) {
            if ($payFare) {
                Khata::checkOpen($date);
            }
            $s = Khata::find('sales', $in->id('sale_id'), 'Sale not found.');
            $left = self::left($s->id);
            foreach ($items as $type => $n) {
                if ($n > ($left[$type] ?? 0)) {
                    throw new Problem('Only :n :name bricks are left to deliver on this challan.', ['n' => Khata::num(max(0, $left[$type] ?? 0)), 'name' => __((string) $type)]);
                }
            }
            $entry = $payFare ? DB::table('entries')->insertGetId(Khata::stamp(['date' => $date, 'kind' => 'out', 'category' => 'transport', 'particulars' => __('Vehicle fare, challan :no', ['no' => $s->no]), 'amount' => $fare])) : null;
            $id = self::deliver($s->id, $date, $items, $in->opt('vehicle', 60), $in->opt('driver', 120), $in->opt('note'), ['address' => $in->opt('address'), 'driver_phone' => $in->opt('driver_phone', 30), 'fare' => $fare, 'entry_id' => $entry]);
            $more = array_filter(self::left($s->id), fn ($n) => $n > 0);
            if (! $more || $r->has('deliver_on')) {
                DB::table('sales')->where('id', $s->id)->update(['deliver_on' => $more ? $next : null]);
            }
            Khata::log('added', 'delivery', Khata::day($date).": challan $s->no, ".Khata::num(array_sum($items)).' pcs');
            return Khata::ok('Delivery saved.') + ['id' => $id, 'party' => $s->customer_id];
        }, 3);
        $out = ['ok' => $answer['ok']];
        if ($office && $in->str('sms') === 'on' && Sms::ready()) {
            $out = Sms::after($out, $answer['party'], $this->showDelivery($answer['id'])['message']);
        }
        $go = ['print' => "/deliveries/{$answer['id']}?print=1", 'new' => '/deliveries/new?saved='.$answer['id'], 'list' => "/deliveries?from=$date"][$in->str('then')] ?? null;
        return $out + ($go ? ['go' => $go] : []);
    }

    public function deleteDelivery(Request $r)
    {
        return Khata::save(function () use ($r) {
            $d = Khata::find('deliveries', (new Input($r))->id(), 'Already deleted.');
            if ($d->entry_id) { // the fare that was paid from cash goes with it
                Khata::checkOpen(DB::table('entries')->where('id', $d->entry_id)->value('date'));
                DB::table('entries')->where('id', $d->entry_id)->delete();
            }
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
            $has = self::materialStock($m->id)[0]['stock'];
            if (in_array($kind, ['used', 'lost'], true) && $n > $has + 0.0001) {
                throw new Problem('Only :n :unit of :name is in stock. Record what was bought first, or count the stock.', ['n' => Khata::num(max(0, $has)), 'unit' => __($m->unit), 'name' => __($m->name)]);
            }
            if ($kind === 'counted') { // the real stock was measured, so the book is moved to match it
                $diff = round($n - $has, 3);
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

    /** Only a material without records can go, so no kiln round loses what it used. */
    public function deleteMaterial(Request $r)
    {
        return Khata::save(function () use ($r) {
            $m = Khata::find('materials', (new Input($r))->id(), 'Already deleted.');
            if ($n = DB::table('material_moves')->where('material_id', $m->id)->count()) {
                throw new Problem(':name has :n records. Delete those from “All records” first.', ['name' => __($m->name), 'n' => $n]);
            }
            DB::table('materials')->where('id', $m->id)->delete();
            Khata::log('deleted', 'material', $m->name, $m);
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
