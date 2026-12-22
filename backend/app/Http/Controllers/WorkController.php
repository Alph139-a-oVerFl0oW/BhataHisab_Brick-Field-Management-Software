<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Purchases and bills, brick production, and labour. */
class WorkController extends Controller
{
    public function purchases()
    {
        return [
            'rows' => Khata::rows("select b.id, b.date, b.category, b.party_id, b.description, b.qty, b.unit, b.rate, b.amount, b.transport, b.market, c.name as cname, p.name as party
                from bills b join categories c on c.id = b.category left join parties p on p.id = b.party_id
                where b.category not in ('majee','load','unload','fire','salary','land','labour','mistree') and b.date between ? and ? order by b.date desc, b.id desc", Khata::span()),
            'spend' => Khata::rows("select c.id as cid, c.name, sum(e.amount) as v from entries e join categories c on c.id = e.category where c.id in ('coal','mud','firewood','sand','fuel','polythene') and e.date between ? and ? group by c.id, c.name order by v desc", Khata::span()),
        ];
    }

    public function saveBill(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $qty = $in->num('qty', 'Quantity');
        $rate = $in->num('rate', 'Rate');
        $amount = $in->amount();
        $paid = round($in->num('paid', 'Paid now') ?? 0, 2);
        $transport = $in->num('transport', 'Vehicle rent') ?: null;
        if ($paid > $amount) {
            throw new Problem('Paid now is more than the bill.');
        }
        $rentPaid = $transport && $in->str('transport_paid') === 'on';
        return Khata::save(function () use ($in, $date, $qty, $rate, $amount, $paid, $transport, $rentPaid) {
            $cat = DB::table('categories')->where(['id' => $in->str('category'), 'kind' => 'out'])->first() ?? throw new Problem('Choose a category.');
            if ($paid || $rentPaid) {
                Khata::checkOpen($date);
            }
            $party = Khata::party($in->str('party', 120), $cat->party_type) ?? throw new Problem('Enter who the bill is from.');
            $text = $in->opt('description') ?? $cat->name;
            DB::table('bills')->insert(Khata::stamp(['date' => $date, 'party_id' => $party, 'category' => $cat->id, 'description' => $text, 'qty' => $qty ?: null, 'unit' => $qty ? $in->opt('unit', 20) : null,
                'rate' => $rate, 'amount' => $amount, 'transport' => $transport, 'market' => $in->opt('market')]));
            $pay = fn ($p, $t, $a, $type) => DB::table('entries')->insert(Khata::stamp(['date' => $date, 'kind' => 'out', 'category' => $cat->id, 'party_id' => $p, 'particulars' => mb_substr($t, 0, 300), 'amount' => $a, 'pay_type' => $type]));
            if ($paid) {
                $pay($party, $text, $paid, 'bill');
            }
            if ($rentPaid) {
                $pay(null, "Vehicle rent: $text", $transport, null);
            }
            Khata::log('added', 'bill', Khata::day($date).": $text, ".Khata::tk($amount));
            return Khata::ok(':name saved.', ['name' => $text]);
        });
    }

    public function deleteBill(Request $r)
    {
        return Khata::save(function () use ($r) {
            $b = Khata::find('bills', (new Input($r))->id(), 'Already deleted.');
            DB::table('bills')->where('id', $b->id)->delete();
            Khata::log('deleted', 'bill', Khata::day($b->date).": $b->description, ".Khata::tk($b->amount), $b);
            return Khata::ok('Bill deleted.');
        });
    }

    public function production()
    {
        $weeks = [];
        foreach (Khata::rows('select date, stage, sum(qty) as n from production where date between ? and ? group by date, stage', Khata::span()) as $x) {
            $back = (date('w', strtotime($x['date'])) + 1) % 7; // weeks start on Saturday
            $w = date('Y-m-d', strtotime("{$x['date']} -$back days"));
            $weeks[$w] ??= ['w' => $w, 'made' => 0, 'loaded' => 0, 'burned' => 0, 'unloaded' => 0, 'lost' => 0];
            $weeks[$w][str_ends_with($x['stage'], '_damaged') ? 'lost' : $x['stage']] += $x['n'];
        }
        krsort($weeks);
        return [
            'stock' => Khata::stock(), 'weeks' => array_slice(array_values($weeks), 0, 30),
            'rows' => Khata::rows('select r.id, r.date, r.stage, r.qty, r.brick_type, r.note, p.name as party, o.name as round from production r left join parties p on p.id = r.party_id left join rounds o on o.id = r.round_id where r.date between ? and ? order by r.date desc, r.id desc limit 300', Khata::span()),
            'rounds' => Khata::rows('select id, name from rounds order by start_date desc, id desc limit 30'),
        ];
    }

    public function saveProduction(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $stage = $in->str('stage');
        $n = round($in->amount('qty', 'Quantity'));
        $title = config('brickfield.stages')[$stage] ?? throw new Problem('Choose a stage.');
        if ($n < 1) {
            throw new Problem('Quantity must be more than 0.');
        }
        return Khata::save(function () use ($in, $date, $stage, $n, $title) {
            $team = ['made' => 'majee', 'loaded' => 'load', 'unloaded' => 'unload', 'burned' => 'fire'][$stage] ?? 'other';
            DB::table('production')->insert(Khata::stamp(['date' => $date, 'stage' => $stage, 'qty' => $n, 'party_id' => Khata::party($in->str('party', 120), $team), 'note' => $in->opt('note'),
                'round_id' => $in->id('round_id') ? Khata::find('rounds', $in->id('round_id'), 'That round was not found.')->id : null, 'brick_type' => in_array($stage, ['unloaded', 'ready_damaged']) ? $in->opt('brick_type', 60) : null]));
            Khata::log('added', 'production', Khata::day($date).": $title, ".Khata::num($n).' pcs');
            return Khata::ok(':n bricks saved.', ['n' => Khata::num($n)]);
        });
    }

    public function deleteProduction(Request $r)
    {
        return Khata::save(function () use ($r) {
            $p = Khata::find('production', (new Input($r))->id(), 'Already deleted.');
            DB::table('production')->where('id', $p->id)->delete();
            Khata::log('deleted', 'production', Khata::day($p->date).': '.config('brickfield.stages')[$p->stage].', '.Khata::num($p->qty).' pcs', $p);
            return Khata::ok('Deleted.');
        });
    }

    public function labour()
    {
        $teams = [];
        foreach (Khata::rows('select id, date, team, headcount from headcounts where date between ? and ? order by date desc, id desc', Khata::span()) as $h) {
            $teams[mb_strtolower($h['team'])] ??= $h;
        }
        ksort($teams);
        if (auth()->user()->role === 'employee') {
            return ['teams' => array_values($teams), 'months' => [], 'staff' => []]; // no money for employees
        }
        return [
            'teams' => array_values($teams),
            'months' => Khata::rows("select date_format(date,'%Y-%m') as m, sum(case when category='labour' then amount else 0 end) as cost, sum(case when category='labour' and unit='roj' then qty else 0 end) as roj,
                sum(case when category='labour' and unit='roj' and qty > 0 then amount else 0 end) as counted, sum(case when category='mistree' then amount else 0 end) as mistree
                from entries where category in ('labour','mistree') and date between ? and ? group by date_format(date,'%Y-%m') order by m desc", Khata::span()),
            'staff' => Khata::rows("select p.id, p.name, date_format(e.date,'%Y-%m') as m, sum(e.amount) as v from entries e join parties p on p.id = e.party_id where e.category='salary' and e.date between ? and ? group by p.id, p.name, date_format(e.date,'%Y-%m') order by p.name", Khata::span()),
        ];
    }

    public function saveHeadcount(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $team = $in->need('team', 'the team');
        $n = $in->num('headcount', 'People') ?? throw new Problem('Enter how many people.');
        return Khata::save(function () use ($date, $team, $n) {
            DB::table('headcounts')->where(['date' => $date, 'team' => $team])->delete();
            DB::table('headcounts')->insert(['date' => $date, 'team' => $team, 'headcount' => (int) round($n)]);
            Khata::log('saved', 'headcount', Khata::day($date).": $team, $n people");
            return Khata::ok(':name saved.', ['name' => $team]);
        });
    }

    public function deleteHeadcount(Request $r)
    {
        return Khata::save(function () use ($r) {
            $h = Khata::find('headcounts', (new Input($r))->id(), 'Already deleted.');
            DB::table('headcounts')->where('id', $h->id)->delete();
            Khata::log('deleted', 'headcount', Khata::day($h->date).": $h->team", $h);
            return Khata::ok('Deleted.');
        });
    }
}
