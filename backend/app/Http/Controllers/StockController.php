<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** The unload khata, and the stock khata with its corrections. */
class StockController extends Controller
{
    /** One unload of a day: a quantity for each brick type, saved together. "item_id" names the records it replaces. */
    public function saveUnload(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $ids = $this->ids($in);
        $items = [];
        foreach ($in->list('item_type') as $i => $type) {
            $n = round(Input::number((string) ($in->list('item_qty')[$i] ?? ''), 'Quantity') ?? 0);
            if ($n > 0) {
                $type = mb_substr(trim((string) $type), 0, 60);
                $items[$type] = ($items[$type] ?? 0) + $n;
            }
        }
        if (! $items) {
            throw new Problem('Enter how many bricks were unloaded.');
        }
        if ($r->user()->role === 'employee' && ($ids || $in->str('new_round') !== '')) {
            throw new Problem('Ask the manager to change a record or start a round.');
        }
        return Khata::save(function () use ($in, $date, $ids, $items) {
            $old = $this->old($ids);
            if ($name = $in->opt('new_round', 60)) {
                $round = DB::table('rounds')->where('name', $name)->value('id') ?? DB::table('rounds')->insertGetId(['name' => $name, 'start_date' => $date, 'created_at' => now(), 'updated_at' => now()]);
            } else {
                $round = $in->id('round_id') ? Khata::find('rounds', $in->id('round_id'), 'That round was not found.')->id : null;
            }
            $party = Khata::party($in->str('party', 120), 'unload');
            DB::table('production')->whereIn('id', $ids)->delete();
            foreach ($items as $type => $n) {
                DB::table('production')->insert(Khata::stamp(['date' => $date, 'stage' => 'unloaded', 'qty' => $n, 'brick_type' => (string) $type ?: null, 'round_id' => $round, 'party_id' => $party, 'note' => $in->opt('note'), 'source' => $old->first()->source ?? null]));
            }
            Khata::log($ids ? 'changed' : 'added', 'production', Khata::day($date).': Unloaded from kiln, '.Khata::num(array_sum($items)).' pcs', $ids ? $old : null);
            return Khata::ok(':n bricks saved.', ['n' => Khata::num(array_sum($items))]);
        });
    }

    public function deleteUnload(Request $r)
    {
        $ids = $this->ids(new Input($r));
        return Khata::save(function () use ($ids) {
            $old = $this->old($ids);
            if ($old->isEmpty()) {
                throw new Problem('Already deleted.');
            }
            DB::table('production')->whereIn('id', $ids)->delete();
            Khata::log('deleted', 'production', Khata::day($old->first()->date).': Unloaded from kiln, '.Khata::num($old->sum('qty')).' pcs', $old);
            return Khata::ok('Deleted.');
        });
    }

    private function ids(Input $in): array
    {
        return array_values(array_unique(array_filter(array_map('intval', $in->list('item_id')))));
    }

    /** The unload records being replaced. All of them must still be there, so two people don’t save over each other. */
    private function old(array $ids)
    {
        $old = DB::table('production')->whereIn('id', $ids)->where('stage', 'unloaded')->lockForUpdate()->get();
        return $old->count() === count($ids) ? $old : throw new Problem('This record was just changed. Close the window and open it again.');
    }

    public function stock(Request $r)
    {
        [$a, $b] = Khata::span();
        $money = $r->user()->role !== 'employee' && $r->user()->opens('sales');
        return [
            'stock' => Khata::stock(),
            'rates' => $money ? (object) array_column(Khata::rows('select i.type as t, sum(i.qty * i.rate) / sum(i.qty) as v from sale_items i join sales s on s.id = i.sale_id where i.rate > 0 and s.date between ? and ? group by i.type', [$a, $b]), 'v', 't') : null,
            'rows' => Khata::rows('select c.id, c.date, c.brick_type, c.qty, c.reason, c.created_at as at, u.name as `by` from stock_changes c left join users u on u.id = c.created_by where c.date between ? and ? order by c.date desc, c.id desc limit 300', [$a, $b]),
        ];
    }

    public function change(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $plus = round($in->num('plus', 'Add to stock') ?? 0);
        $minus = round($in->num('minus', 'Take from stock') ?? 0);
        if (($plus > 0) === ($minus > 0)) {
            throw new Problem('Fill in one box: add to stock, or take from stock.');
        }
        if (max($plus, $minus) > 1e9) {
            throw new Problem('That number is too large.');
        }
        $reason = $in->need('reason', 'the reason', 300);
        $type = $in->str('brick_type', 60);
        if ($type === '') {
            throw new Problem('Choose a brick type.');
        }
        return Khata::save(function () use ($date, $plus, $minus, $reason, $type) {
            DB::table('stock_changes')->insert(Khata::stamp(['date' => $date, 'brick_type' => $type === 'raw' ? null : $type, 'qty' => $plus - $minus, 'reason' => $reason]));
            Khata::log('added', 'stock change', Khata::day($date).": $reason, ".($type === 'raw' ? 'Raw bricks' : $type).', '.($plus > 0 ? '+' : '').Khata::num($plus - $minus));
            return Khata::ok('Stock saved.');
        });
    }

    public function deleteChange(Request $r)
    {
        return Khata::save(function () use ($r) {
            $c = Khata::find('stock_changes', (new Input($r))->id(), 'Already deleted.');
            DB::table('stock_changes')->where('id', $c->id)->delete();
            Khata::log('deleted', 'stock change', Khata::day($c->date).": $c->reason", $c);
            return Khata::ok('Deleted.');
        });
    }
}
