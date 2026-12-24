<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    public function overview(Request $r)
    {
        $today = today()->toDateString();
        [$a, $b] = Khata::span();
        $u = $r->user();
        if ($u->role === 'employee' || ! $u->opens('cash')) {
            return ['today' => $today, 'stock' => Khata::stock()]; // no money for people without the cash book
        }
        $all = $u->opens('profit');
        $skip = config('brickfield.non_cost');
        $marks = Khata::marks($skip);
        $last = Khata::one("select max(date) as d from entries where account='cash' and date <= ? and date between ? and ?", [$today, $a, $b])['d'] ?? null;
        if (! $last) {
            return ['today' => $today, 'last' => null, 'stock' => Khata::stock()];
        }
        $from = date('Y-m-d', strtotime("$last -13 days"));
        $spent = array_column(Khata::rows("select date, sum(amount) as v from entries where account='cash' and kind='out' and date between ? and ? group by date", [$from, $last]), 'v', 'date');
        $byDay = [];
        for ($i = 0; $i < 14; $i++) {
            $d = date('Y-m-d', strtotime("$from +$i days"));
            $byDay[] = ['date' => $d, 'spent' => $spent[$d] ?? 0];
        }
        $month = substr($last, 0, 7);
        $t = Khata::one("select coalesce(sum(case when kind='in' then amount else 0 end),0) as i, coalesce(sum(case when kind='out' then amount else 0 end),0) as o from entries where account='cash' and date = ?", [$today]);
        return [
            'today' => $today, 'last' => $last, 'month' => $month, 'inHand' => Khata::opening(date('Y-m-d', strtotime("$today +1 day"))), 'in' => $t['i'], 'out' => $t['o'], 'stock' => Khata::stock(),
            'dues' => ! $u->opens('dues') ? null : Khata::value('select sum(greatest(due,0)) as v from (select s.total - '.Khata::SALE_PAID.' as due from sales s) x'),
            'loans' => ! $u->opens('loans') ? null : Khata::value("select sum(case when category='loan_in' then amount when category='loan_out' then -amount else 0 end) as v from entries"),
            'cost' => $all ? Khata::value("select sum(amount) as v from entries where kind='out' and category not in ($marks) and date between ? and ?", [...$skip, $a, $b]) : null,
            'owner' => $all ? Khata::value("select sum(amount) as v from entries where (category='owner' or account='direct') and date between ? and ?", [$a, $b]) : null,
            'byDay' => $byDay,
            'byCat' => Khata::rows("select c.id as cid, c.name, sum(e.amount) as v from entries e join categories c on c.id = e.category where e.kind='out' and e.account='cash' and e.category not in ($marks) and date_format(e.date,'%Y-%m') = ? group by c.id, c.name order by v desc limit 8", [...$skip, $month]),
        ];
    }

    private function range(Request $r): array
    {
        [$a, $b] = Khata::span();
        return [Input::isDate($r->query('from')) ? $r->query('from') : $a, Input::isDate($r->query('to')) ? $r->query('to') : min($b, max($a, today()->toDateString()))];
    }

    public function reports(Request $r)
    {
        [$from, $to] = $this->range($r);
        $cat = $r->query('category');
        return [
            'from' => $from, 'to' => $to, 'open' => Khata::opening($from), 'made' => Khata::stock()['made'],
            'cats' => array_map(fn ($c) => (array) $c, DB::table('categories')->orderBy('sort')->get(['id', 'name', 'kind'])->all()),
            'rows' => Khata::rows("select date_format(date,'%Y-%m') as m, category, account, sum(amount) as v from entries where date between ? and ? group by date_format(date,'%Y-%m'), category, account", [$from, $to]),
            'fuel' => Khata::value("select sum(qty) as v from entries where unit='ltr' and category='fuel' and date between ? and ?", [$from, $to]),
            'list' => is_string($cat) ? Khata::rows(Khata::ENTRY.' where e.category = ? and e.date between ? and ? order by e.date, e.id', [$cat, $from, $to]) : [],
        ];
    }

    public function export(Request $r)
    {
        [$from, $to] = $this->range($r);
        $items = [];
        foreach (Khata::rows('select sale_id, type, qty, rate from sale_items order by id') as $i) {
            $items[$i['sale_id']][] = "{$i['type']}: {$i['qty']} at {$i['rate']}";
        }
        $in = [$from, $to];
        return [
            'from' => $from, 'to' => $to, 'opening' => Khata::opening($from),
            'entries' => Khata::rows(Khata::ENTRY.' where e.date between ? and ? order by e.date, e.kind, e.id', $in),
            'sales' => array_map(fn ($s) => $s + ['items' => implode('; ', $items[$s['id']] ?? [])], Khata::rows('select s.id, s.no, s.date, s.total, p.name as customer, p.phone, s.area, '.Khata::SALE_PAID.' as paid from sales s join parties p on p.id = s.customer_id where s.date between ? and ? order by s.date, s.id', $in)),
            'bills' => Khata::rows('select b.date, b.description, b.qty, b.unit, b.rate, b.amount, b.transport, p.name as party, c.name as cname from bills b left join parties p on p.id = b.party_id join categories c on c.id = b.category where b.date between ? and ? order by b.date, b.id', $in),
            'production' => Khata::rows('select r.date, r.stage, r.brick_type, r.qty, r.note, p.name as party from production r left join parties p on p.id = r.party_id where r.date between ? and ? order by r.date, r.id', $in),
            'parties' => Khata::rows("select p.name, p.type, p.place, p.phone, coalesce(e.v,0) + coalesce(b.v,0) - coalesce(s.v,0) as bal from parties p
                left join (select party_id, sum(case when kind='in' then amount else -amount end) as v from entries group by party_id) e on e.party_id = p.id
                left join (select party_id, sum(amount) as v from bills group by party_id) b on b.party_id = p.id
                left join (select customer_id, sum(total) as v from sales group by customer_id) s on s.customer_id = p.id order by p.type, p.name"),
        ];
    }

    public function activity()
    {
        return ['rows' => array_map(function ($a) {
            $a['at'] = date('c', strtotime($a['at']));
            return $a;
        }, Khata::rows('select a.id, a.created_at as at, a.action, a.entity, a.summary, u.name from activity a left join users u on u.id = a.user_id order by a.id desc limit 300'))];
    }
}
