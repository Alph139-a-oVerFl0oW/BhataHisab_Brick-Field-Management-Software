<?php

namespace App\Http\Controllers;

use App\Support\Files;
use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Tools, machines and other goods: what there is, who has it, and what was broken or lost. */
class GoodsController extends Controller
{
    private const BACK = "coalesce((select sum(qty) from goods_moves where issue_id = m.id), 0)";

    public function index(Request $r)
    {
        $sum = fn (string $when, string $what = 'm.qty') => "coalesce(sum(case when $when then $what else 0 end), 0)";
        $goods = Khata::rows('select g.id, g.name, g.category, g.vendor, g.warranty_until, g.file_id, f.thumb, '.$sum("m.kind = 'added'").' as total, '.$sum("m.kind = 'added'", 'm.qty * coalesce(m.price, 0)').' as cost, '
            .$sum("m.kind = 'damaged'").' as damaged, '.$sum("m.kind = 'lost'").' as lost, '.$sum("m.kind = 'issued'").' - '.$sum('m.issue_id is not null').' as issued, '.$sum("m.kind = 'returned'").' as good, '.$sum("m.issue_id is not null and m.kind <> 'lost'").' as came
            from goods g left join goods_moves m on m.goods_id = g.id left join files f on f.id = g.file_id group by g.id, g.name, g.category, g.vendor, g.warranty_until, g.file_id, f.thumb order by g.id desc');
        $goods = array_map(function ($g) use ($r) {
            $g['stock'] = round($g['total'] - $g['damaged'] - $g['lost'] - $g['issued'], 2);
            $g['price'] = $r->user()->role === 'employee' ? null : ($g['total'] > 0 ? round($g['cost'] / $g['total'], 2) : 0);
            unset($g['cost']);
            return $g;
        }, $goods);
        $in = new Input($r);
        [$where, $p] = [['1=1'], []];
        foreach (['m.goods_id = ?' => $in->id('goods'), 'm.kind = ?' => $in->opt('kind', 10), 'm.date >= ?' => Input::isDate($r->query('from')) ? $r->query('from') : null, 'm.date <= ?' => Input::isDate($r->query('to')) ? $r->query('to') : null] as $w => $v) {
            if ($v) {
                [$where[], $p[]] = [$w, $v];
            }
        }
        return [
            'goods' => $goods,
            'out' => Khata::rows('select m.id, m.goods_id, m.date, m.qty, m.person, m.place, m.note, '.self::BACK." as back from goods_moves m where m.kind = 'issued' and ".self::BACK." < m.qty order by m.date desc, m.id desc"),
            'moves' => Khata::rows('select m.id, m.goods_id, m.issue_id, m.date, m.kind, m.qty, m.person, m.place, m.note, m.file_id, m.created_at as at, i.person as giver, u.name as `by` from goods_moves m
                left join goods_moves i on i.id = m.issue_id left join users u on u.id = m.created_by where '.implode(' and ', $where).' order by m.date desc, m.id desc limit 500', $p),
        ];
    }

    /** New goods, or a correction of their details. */
    public function save(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $row = ['name' => $in->need('name', 'a name'), 'category' => $in->opt('category', 80), 'vendor' => $in->opt('vendor', 120), 'warranty_until' => $in->str('warranty_until') === '' ? null : $in->date('warranty_until'), 'updated_at' => now()];
        $qty = $id ? 0 : $in->amount('qty', 'Quantity');
        $price = $id ? 0 : round($in->num('price', 'Unit price') ?? 0, 2);
        $date = $id ? null : $in->date();
        $gone = [];
        $answer = Files::saving($r, 'goods', function ($file) use ($id, $row, $qty, $price, $date, &$gone) {
            if (DB::table('goods')->where('name', $row['name'])->when($id, fn ($q) => $q->where('id', '!=', $id))->exists()) {
                throw new Problem(':name is already in the list. Use “Add more” there.', ['name' => $row['name']]);
            }
            if ($id) {
                $old = Khata::find('goods', $id, 'Already deleted.');
                DB::table('goods')->where('id', $id)->update($row + ($file ? ['file_id' => $file] : []));
                if ($file && $old->file_id) {
                    $gone[] = $this->drop($old->file_id);
                }
            } else {
                $new = DB::table('goods')->insertGetId($row + ['file_id' => $file, 'created_by' => auth()->id(), 'created_at' => now()]);
                DB::table('goods_moves')->insert(Khata::stamp(['goods_id' => $new, 'date' => $date, 'kind' => 'added', 'qty' => $qty, 'price' => $price]));
            }
            Khata::log($id ? 'changed' : 'added', 'goods', $row['name'].($id ? '' : ', '.Khata::num($qty)), $old ?? null);
            return Khata::ok(':name saved.', ['name' => $row['name']]);
        });
        Files::remove(array_filter($gone));
        return $answer;
    }

    private function drop(int $file): ?string
    {
        $name = DB::table('files')->where('id', $file)->value('file');
        DB::table('files')->where('id', $file)->delete();
        return $name;
    }

    private function stock(int $goods): float
    {
        return Khata::value("select sum(case when kind = 'added' then qty when kind = 'issued' then -qty when kind = 'returned' then qty when issue_id is null then -qty else 0 end) as v from goods_moves where goods_id = ?", [$goods]);
    }

    private function enough(object $g, float $need): void
    {
        $has = $this->stock($g->id);
        if ($need > $has + 0.001) {
            throw new Problem('Only :n of :name is in stock.', ['n' => Khata::num(max(0, $has)), 'name' => $g->name]);
        }
    }

    /** More of the same goods, giving them out, or marking them broken or lost while in stock. */
    public function move(Request $r)
    {
        $in = new Input($r);
        $kind = $in->str('kind');
        if (! in_array($kind, ['added', 'issued', 'damaged', 'lost'], true)) {
            throw new Problem('Choose what happened.');
        }
        $row = ['date' => $in->date(), 'kind' => $kind, 'qty' => $in->amount('qty', 'Quantity'), 'note' => $in->opt('note'),
            'price' => $kind === 'added' ? round($in->num('price', 'Unit price') ?? 0, 2) : null,
            'person' => $kind === 'issued' ? $in->need('person', 'who takes it') : null, 'place' => $kind === 'issued' ? $in->opt('place', 160) : null];
        return Files::saving($r, 'goods', function ($file) use ($in, $kind, $row) {
            $g = Khata::find('goods', $in->id('goods_id'), 'Choose the goods.');
            if ($kind !== 'added') {
                $this->enough($g, $row['qty']);
            }
            DB::table('goods_moves')->insert(Khata::stamp($row + ['goods_id' => $g->id, 'file_id' => $file]));
            Khata::log('added', 'goods', "$g->name: $kind ".Khata::num($row['qty']).($row['person'] ? ", {$row['person']}" : ''));
            return Khata::ok(':name saved.', ['name' => $g->name]);
        });
    }

    /** Goods come back: some good, some broken, some lost. */
    public function giveBack(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $parts = array_filter(['returned' => $in->num('good', 'Good') ?? 0, 'damaged' => $in->num('damaged', 'Damaged') ?? 0, 'lost' => $in->num('lost', 'Lost') ?? 0], fn ($n) => $n > 0);
        if (! $parts) {
            throw new Problem('Enter how many came back, were damaged or were lost.');
        }
        return Files::saving($r, 'goods', function ($file) use ($in, $date, $parts) {
            $i = Khata::find('goods_moves', $in->id('issue_id'), 'Already deleted.');
            $left = $i->qty - DB::table('goods_moves')->where('issue_id', $i->id)->sum('qty');
            if ($i->kind !== 'issued' || array_sum($parts) > $left + 0.001) {
                throw new Problem('Only :n is still out.', ['n' => Khata::num(max(0, $left))]);
            }
            foreach ($parts as $kind => $n) {
                DB::table('goods_moves')->insert(Khata::stamp(['goods_id' => $i->goods_id, 'issue_id' => $i->id, 'date' => $date, 'kind' => $kind, 'qty' => $n, 'note' => $in->opt('note'), 'file_id' => $file]));
            }
            $name = DB::table('goods')->where('id', $i->goods_id)->value('name');
            Khata::log('added', 'goods', "$name: back from $i->person, ".Khata::num(array_sum($parts)));
            return Khata::ok(':name saved.', ['name' => $name]);
        });
    }

    /** Takes one line of the history back, as long as the stock stays right. */
    public function deleteMove(Request $r)
    {
        $gone = [];
        $answer = Khata::save(function () use ($r, &$gone) {
            $m = Khata::find('goods_moves', (new Input($r))->id(), 'Already deleted.');
            $g = Khata::find('goods', $m->goods_id, 'Already deleted.');
            if ($m->kind === 'issued' && DB::table('goods_moves')->where('issue_id', $m->id)->exists()) {
                throw new Problem('Some of it already came back. Delete that first.');
            }
            if ($m->kind === 'added' && DB::table('goods_moves')->where(['goods_id' => $g->id, 'kind' => 'added'])->count() === 1) {
                throw new Problem('This is the first entry. Delete the goods from the stock list instead.');
            }
            DB::table('goods_moves')->where('id', $m->id)->delete();
            if ($this->stock($g->id) < -0.001) {
                throw new Problem('This can’t be deleted, because the goods were given out after it.');
            }
            if ($m->file_id && ! DB::table('goods_moves')->where('file_id', $m->file_id)->exists()) {
                $gone[] = $this->drop($m->file_id);
            }
            Khata::log('deleted', 'goods', "$g->name: $m->kind ".Khata::num($m->qty), $m);
            return Khata::ok('Deleted.');
        });
        Files::remove(array_filter($gone));
        return $answer;
    }

    public function delete(Request $r)
    {
        $gone = [];
        $answer = Khata::save(function () use ($r, &$gone) {
            $g = Khata::find('goods', (new Input($r))->id(), 'Already deleted.');
            $moves = DB::table('goods_moves')->where('goods_id', $g->id)->get();
            DB::table('goods')->where('id', $g->id)->delete();
            foreach ($moves->pluck('file_id')->push($g->file_id)->filter()->unique() as $f) {
                $gone[] = $this->drop($f);
            }
            Khata::log('deleted', 'goods', $g->name, ['goods' => $g, 'moves' => $moves]);
            return Khata::ok('Deleted.');
        });
        Files::remove(array_filter($gone));
        return $answer;
    }
}
