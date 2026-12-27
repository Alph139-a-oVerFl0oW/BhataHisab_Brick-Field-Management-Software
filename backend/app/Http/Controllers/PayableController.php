<?php

namespace App\Http\Controllers;

use App\Support\Customer;
use App\Support\Khata;
use Illuminate\Http\Request;

/** Everything the brick field will get and has to pay, from the whole khata. Each part is shown only to people who have its page. */
class PayableController extends Controller
{
    public function index(Request $r)
    {
        $u = $r->user();
        $rows = [];
        $add = function (array $list, string $kind, int $sign) use (&$rows) {
            foreach ($list as $x) {
                $rows[] = ['id' => $x['id'], 'name' => $x['name'], 'phone' => $x['phone'], 'place' => $x['place'], 'kind' => $kind, 'amount' => round($sign * $x['v'], 2)];
            }
        };
        $add(Khata::rows('select p.id, p.name, p.phone, p.place, sum(x.due) as v from (select s.customer_id, s.total - '.Khata::SALE_PAID.' as due from sales s) x join parties p on p.id = x.customer_id where x.due >= 0.01 group by p.id, p.name, p.phone, p.place'), 'due', 1);
        if ($advances = Customer::advances()) { // money in hand for bricks that are still to be given
            $ids = array_keys($advances);
            $add(array_map(fn ($p) => $p + ['v' => $advances[$p['id']]], Khata::rows('select id, name, phone, place from parties where id in ('.Khata::marks($ids).')', $ids)), 'advance', -1);
        }
        if ($u->opens('cash')) {
            // Only people with a written bill: a payment alone does not say what the work was worth
            $add(Khata::rows("select p.id, p.name, p.phone, p.place, b.v - coalesce(e.v, 0) as v from parties p join (select party_id, sum(amount) as v from bills where party_id is not null group by party_id) b on b.party_id = p.id
                left join (select party_id, sum(case when kind = 'out' then amount else -amount end) as v from entries where party_id is not null and category not in ('loan_in','loan_out','loan_given','loan_back','sale','salary') group by party_id) e on e.party_id = p.id
                where b.v - coalesce(e.v, 0) >= 0.01"), 'bill', -1);
        }
        if ($u->opens('loans')) {
            foreach (LoanController::people() as $p) {
                if (abs($p['net']) >= 0.01) {
                    $add([$p + ['v' => $p['net']]], 'loan', 1);
                }
            }
        }
        return ['rows' => $rows, 'bills' => $u->opens('cash'), 'loans' => $u->opens('loans')];
    }
}
