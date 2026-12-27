<?php

namespace App\Http\Controllers;

use App\Support\Customer;
use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** The ledger (groups of cost, and the people in them, season by season) and the customer list. */
class LedgerController extends Controller
{
    /** One line for each group, person, season and unit. The website adds them up for each view. */
    public function index()
    {
        return [
            'now' => Khata::season()['id'],
            'seasons' => array_map(fn ($s) => (array) $s, DB::table('seasons')->orderBy('start_date')->get(['id', 'name'])->all()),
            'groups' => array_map(fn ($c) => (array) $c, DB::table('categories')->where('kind', 'out')->orderBy('sort')->get(['id', 'name'])->all()),
            // A payment that settles a bill carries no quantity of its own, so nothing is counted twice
            'rows' => Khata::rows("select x.category, x.party_id, p.name, p.type, n.id as season, x.unit, sum(x.paid) as paid, sum(x.billed) as billed, sum(x.qty) as qty from (
                    select category, party_id, date, coalesce(unit,'') as unit, amount as paid, 0 as billed, case when coalesce(pay_type,'') = 'bill' then 0 else coalesce(qty,0) end as qty from entries where kind = 'out'
                    union all select category, party_id, date, coalesce(unit,''), 0, amount, coalesce(qty,0) from bills) x
                join seasons n on x.date between n.start_date and n.end_date left join parties p on p.id = x.party_id
                group by x.category, x.party_id, p.name, p.type, n.id, x.unit"),
        ];
    }

    public function customers()
    {
        $advance = Customer::advances();
        return ['today' => today()->toDateString(), 'rows' => array_map(fn ($c) => $c + ['advance' => $advance[$c['id']] ?? 0], Khata::rows('select p.id, p.name, p.phone, p.place, p.terms, p.pay_on, p.due_note, p.active,
                coalesce(sum(x.qty),0) as qty, coalesce(sum(x.gone),0) as delivered, coalesce(sum(x.total),0) as total, coalesce(sum(x.paid),0) as paid, coalesce(sum(case when x.opening = 1 then x.total else 0 end),0) as prev
                from parties p left join (select s.customer_id, s.total, s.opening, '.Khata::SALE_PAID.' as paid, '.Khata::SALE_QTY.' as qty, '.Khata::SALE_GONE." as gone from sales s) x on x.customer_id = p.id
                where p.type = 'customer' group by p.id, p.name, p.phone, p.place, p.terms, p.pay_on, p.due_note, p.active order by p.id desc"))];
    }

    /** A customer with what they owed before the app. */
    public function saveCustomer(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $name = preg_replace('/\s+/u', ' ', $in->need('name', 'the customer’s name'));
        $prev = round($in->num('previous', 'Previous due') ?? 0, 2);
        $row = ['name' => $name, 'phone' => $in->opt('phone', 30), 'place' => $in->opt('place'), 'terms' => $in->opt('note', 1000), 'updated_at' => now()];
        return Khata::save(function () use ($id, $name, $prev, $row) {
            if (DB::table('parties')->where(['name' => $name, 'type' => 'customer'])->when($id, fn ($q) => $q->where('id', '!=', $id))->exists()) {
                throw new Problem('A customer named :name is already in your khata. Add the village or the father’s name to tell them apart.', ['name' => $name]);
            }
            $old = $id ? Khata::find('parties', $id, 'Person not found.') : null;
            if ($old && $old->type !== 'customer') {
                throw new Problem('Person not found.');
            }
            if ($old) {
                DB::table('parties')->where('id', $id)->update($row);
            } else {
                $id = DB::table('parties')->insertGetId($row + ['type' => 'customer', 'created_at' => now()]);
            }
            $this->previous($id, $prev);
            Khata::log($old ? 'changed' : 'added', 'person', $name.($prev > 0 ? ', '.Khata::tk($prev).' previous due' : ''), $old);
            return Khata::ok(':name saved.', ['name' => $name]);
        });
    }

    private function previous(int $customer, float $amount): void
    {
        $s = DB::table('sales')->where(['customer_id' => $customer, 'opening' => true])->lockForUpdate()->first();
        if (! $s) {
            if ($amount > 0) {
                DB::table('sales')->insert(Khata::stamp(['no' => "OLD-$customer", 'date' => today()->toDateString(), 'customer_id' => $customer, 'transport' => 0, 'discount' => 0, 'total' => $amount, 'opening' => true]));
            }
            return;
        }
        $paid = Khata::value('select '.Khata::SALE_PAID.' as v from sales s where s.id = ?', [$s->id]);
        if ($amount < $paid - 0.001) {
            throw new Problem(':a of the previous due is already paid, so it can’t be less than that.', ['a' => Khata::tk($paid)]);
        }
        if ($amount > 0) {
            DB::table('sales')->where('id', $s->id)->update(['total' => $amount, 'updated_at' => now()]);
        } else {
            DB::table('sales')->where('id', $s->id)->delete();
        }
    }
}
