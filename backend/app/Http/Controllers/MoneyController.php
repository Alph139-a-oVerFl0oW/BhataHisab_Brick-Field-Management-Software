<?php

namespace App\Http\Controllers;

use App\Support\Customer;
use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use App\Support\Sms;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

use Illuminate\Support\Facades\Http;

/** Profit and loss, sales by area, and dues with SMS reminders. */
class MoneyController extends Controller
{
    /**
     * Sales count when the challan is written. A cost is the work or bills recorded for a person.
     * Where no bill is recorded, what was paid counts instead, so nothing is counted twice.
     */
    public function profit()
    {
        $span = Khata::span();
        $skip = config('brickfield.non_cost');
        $paid = Khata::rows("select category, party_id, sum(amount) as amount, sum(case when pay_type='advance' or account='direct' then amount else 0 end) as v from entries
            where kind='out' and category not in (".Khata::marks($skip).') and date between ? and ? group by category, party_id', [...$skip, ...$span]);
        $bills = [];
        foreach (Khata::rows('select category, party_id, sum(amount) as amount from bills where date between ? and ? group by category, party_id', $span) as $b) {
            $bills[$b['category'].'|'.$b['party_id']] = $b;
        }
        $cost = [];
        $ahead = $open = $unpaid = 0;
        foreach ($paid as $p) {
            $b = $p['party_id'] ? ($bills[$p['category'].'|'.$p['party_id']] ?? null) : null;
            unset($bills[$p['category'].'|'.$p['party_id']]);
            $cost[$p['category']] = ($cost[$p['category']] ?? 0) + ($b['amount'] ?? $p['amount']);
            if ($b) {
                $ahead += max(0, $p['amount'] - $b['amount']);
                $unpaid += max(0, $b['amount'] - $p['amount']);
            } else {
                $open += $p['v'];
            }
        }
        foreach ($bills as $b) { // recorded, but nothing paid in this season
            $cost[$b['category']] = ($cost[$b['category']] ?? 0) + $b['amount'];
            $unpaid += $b['amount'];
        }
        arsort($cost);
        $names = DB::table('categories')->pluck('name', 'id');
        $list = fn (array $a) => array_map(fn ($k, $v) => ['cid' => $k, 'name' => $names[$k], 'v' => round($v, 2)], array_keys($a), $a);
        $income = ['sale' => Khata::value('select sum(total) as v from sales where opening = 0 and date between ? and ?', $span)];
        foreach (Khata::rows("select category, sum(amount) as v from entries where kind='in' and category not in ('owner','sale','loan_in','loan_back') and date between ? and ? group by category order by v desc", $span) as $x) {
            $income[$x['category']] = $x['v'];
        }
        $stock = Khata::stock();
        return ['season' => Khata::season(), 'income' => $list($income), 'cost' => $list($cost), 'ahead' => round($ahead, 2), 'openAdvances' => round($open, 2), 'unpaid' => round($unpaid, 2),
            'bricks' => Khata::value('select sum(i.qty) as v from sale_items i join sales s on s.id = i.sale_id where s.date between ? and ?', $span), 'ready' => $stock['ready'], 'raw' => $stock['raw']];
    }

    public function areas()
    {
        return ['rows' => Khata::rows("select coalesce(s.area,'') as area, count(*) as n, coalesce(sum(i.q),0) as bricks, sum(s.total) as total, sum(coalesce(e.v,0) + coalesce(a.v,0)) as paid from sales s
            left join (select sale_id, sum(qty) as q from sale_items group by sale_id) i on i.sale_id = s.id
            left join (select sale_id, sum(case when kind='in' then amount else -amount end) as v from entries where sale_id is not null group by sale_id) e on e.sale_id = s.id
            left join (select sale_id, sum(amount) as v from allocations group by sale_id) a on a.sale_id = s.id
            where s.opening = 0 and s.date between ? and ? group by coalesce(s.area,'') order by total desc", Khata::span())];
    }

    private function dueRows(): array
    {
        $advance = Customer::advances();
        $rows = Khata::rows("select p.id, p.name, p.phone, p.place, p.pay_on, p.due_note, sum(x.wait) as waiting, min(x.date) as since, sum(x.due) as due, count(*) as n, (select max(created_at) from sms_log where party_id = p.id and sent = 1) as reminded
            from (select s.customer_id, s.date, s.total - ".Khata::SALE_PAID.' as due, '.Khata::SALE_QTY.' - '.Khata::SALE_GONE.' as wait from sales s) x join parties p on p.id = x.customer_id where x.due > 0 group by p.id, p.name, p.phone, p.place, p.pay_on, p.due_note order by due desc');
        return array_map(fn ($r) => $r + ['advance' => $advance[$r['id']] ?? 0], $rows);
    }

    private function text(array $row): string
    {
        $set = Khata::settings();
        return strtr($set['smsTemplate'], ['{name}' => $row['name'], '{company}' => $set['company'], '{due}' => Khata::num($row['due'])]);
    }

    /** Dues of every season, because an old due is still a due. */
    public function dues()
    {
        return ['today' => today()->toDateString(), 'ready' => (bool) config('brickfield.sms_key'), 'rows' => array_map(fn ($r) => ['mobile' => Sms::mobile($r['phone']), 'message' => $this->text($r)] + $r, $this->dueRows())];
    }

    public function sms(Request $r)
    {
        $key = config('brickfield.sms_key') ?: throw new Problem('SMS is not connected yet. Add SMS_API_KEY to the backend .env file.');
        $ids = array_unique(array_map('intval', (array) $r->input('item_id', [])));
        if (! $ids || count($ids) > 30) {
            throw new Problem('Choose between 1 and 30 customers.');
        }
        $sent = $failed = $skipped = 0;
        foreach ($this->dueRows() as $row) {
            if (! in_array($row['id'], $ids, true)) {
                continue;
            }
            $to = Sms::mobile($row['phone']);
            // One reminder a day at most, even if the button is pressed twice
            if (! $to || ! cache()->add("sms:{$row['id']}", 1, 86400)) {
                $skipped++;
                continue;
            }
            $msg = $this->text($row);
            try {
                $ok = Http::asForm()->timeout(12)->post(config('brickfield.sms_url'), ['api_key' => $key, 'msg' => $msg, 'to' => $to])->json('error') === 0;
            } catch (\Throwable) {
                $ok = false;
            }
            DB::table('sms_log')->insert(['party_id' => $row['id'], 'phone' => $to, 'message' => $msg, 'sent' => $ok, 'user_id' => auth()->id(), 'created_at' => now()]);
            if ($ok) {
                $sent++;
            } else {
                $failed++;
                cache()->forget("sms:{$row['id']}");
            }
        }
        Khata::log('sent', 'SMS reminder', "$sent sent, $failed failed, $skipped skipped");
        return $failed && ! $sent ? response()->json(['error' => __('The SMS service refused the messages. Check the API key and balance.')], 422)
            : Khata::ok(':a sent, :b failed, :c skipped (no valid mobile number, or already reminded today).', ['a' => $sent, 'b' => $failed, 'c' => $skipped]);
    }
}
