<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PeopleController extends Controller
{
    public function index(Request $r)
    {
        $t = array_key_exists((string) $r->query('type'), config('brickfield.party_types')) ? $r->query('type') : null;
        [$a, $b] = Khata::span();
        $sum = fn (string $table, string $col, string $value) => "left join (select $col as pid, sum(case when date < ? then $value else 0 end) as prev, sum(case when date >= ? then $value else 0 end) as v from $table where date <= ? group by $col)";
        $sql = 'select p.id, p.name, p.type, p.place, p.phone, p.active, coalesce(o.v,0) as paid, coalesce(i.v,0) as got, coalesce(b.v,0) as billed, coalesce(s.v,0) as sold,
                coalesce(i.prev,0) + coalesce(b.prev,0) - coalesce(o.prev,0) - coalesce(s.prev,0) as prev from parties p '
            .$sum('entries', 'party_id', "case when kind='out' then amount else 0 end").' o on o.pid = p.id '.$sum('entries', 'party_id', "case when kind='in' then amount else 0 end").' i on i.pid = p.id '
            .$sum('bills', 'party_id', 'amount').' b on b.pid = p.id '.$sum('sales', 'customer_id', 'total').' s on s.pid = p.id';
        return ['rows' => Khata::rows($sql.($t ? ' where p.type = ?' : '').' order by p.active desc, coalesce(o.v,0) + coalesce(i.v,0) desc, p.name', [...array_merge(...array_fill(0, 4, [$a, $a, $b])), ...($t ? [$t] : [])])];
    }

    public function show(int $id)
    {
        return [
            'party' => Khata::one('select id, name, type, phone, place, terms, active from parties where id = ?', [$id]) ?? abort(404),
            'lines' => Khata::rows("select * from (
                select 'entry' as src, e.id, e.date, e.particulars as text, coalesce(e.pay_type, c.name) as sub, case when e.kind='in' then e.amount else 0 end as plus, case when e.kind='out' then e.amount else 0 end as minus, e.qty, e.unit, null as rate, e.account='direct' as direct, 3 as pos
                    from entries e join categories c on c.id = e.category where e.party_id = ?
                union all select 'bill', b.id, b.date, b.description, 'work', b.amount, 0, b.qty, b.unit, b.rate, 0, 2 from bills b where b.party_id = ?
                union all select 'sale', s.id, s.date, case when s.opening = 1 then 'Previous due' else concat('Challan ', s.no) end, 'sale', 0, s.total, null, null, null, 0, 1 from sales s where s.customer_id = ?) x where date <= ? order by date, pos, id", [$id, $id, $id, Khata::season()['to']]),
            'from' => Khata::season()['from'],
            'byType' => Khata::rows("select coalesce(pay_type,'normal') as t, sum(amount) as v from entries where party_id = ? and kind='out' and date between ? and ? group by coalesce(pay_type,'normal') order by v desc", [$id, ...Khata::span()]),
        ];
    }

    public function save(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $type = $in->str('type');
        if (! array_key_exists($type, config('brickfield.party_types'))) {
            throw new Problem('Choose what this person does.');
        }
        $row = ['name' => $in->need('name', 'a name'), 'type' => $type, 'phone' => $in->opt('phone', 30), 'place' => $in->opt('place'), 'terms' => $in->opt('terms', 1000), 'active' => $in->str('active') !== 'no', 'updated_at' => now()];
        return Khata::save(function () use ($id, $row) {
            if ($id) {
                $old = Khata::find('parties', $id, 'Person not found.');
                DB::table('parties')->where('id', $id)->update($row);
                Khata::log('changed', 'person', $row['name'], $old);
                return Khata::ok('Changes saved.');
            }
            $id = DB::table('parties')->insertGetId($row + ['created_at' => now()]);
            Khata::log('added', 'person', $row['name']);
            return Khata::ok('Saved.', [], "/parties/$id");
        });
    }

    public function merge(Request $r)
    {
        $in = new Input($r);
        return Khata::save(function () use ($in) {
            $from = Khata::find('parties', $in->id(), 'Person not found.');
            $into = DB::table('parties')->get()->first(fn ($p) => $p->id === $in->id('into')) ?? throw new Problem('Pick a person from the list.');
            if ($into->id === $from->id) {
                throw new Problem('Pick a different person.');
            }
            // Each customer has one previous due, so two become one
            $dues = DB::table('sales')->whereIn('customer_id', [$from->id, $into->id])->where('opening', true)->orderByRaw('customer_id = ? desc', [$into->id])->get();
            if ($dues->count() === 2) {
                DB::table('entries')->where('sale_id', $dues[1]->id)->update(['sale_id' => $dues[0]->id]);
                DB::table('allocations')->where('sale_id', $dues[1]->id)->update(['sale_id' => $dues[0]->id]);
                DB::table('sales')->where('id', $dues[0]->id)->update(['total' => $dues[0]->total + $dues[1]->total]);
                DB::table('sales')->where('id', $dues[1]->id)->delete();
            }
            if (DB::table('payroll_staff')->whereIn('party_id', [$from->id, $into->id])->count() === 2) {
                throw new Problem('Both are on the payroll, so they can’t become one.');
            }
            foreach (['payroll_staff' => 'party_id', 'payslips' => 'party_id', 'entries' => 'party_id', 'bills' => 'party_id', 'production' => 'party_id', 'sales' => 'customer_id'] as $table => $col) {
                DB::table($table)->where($col, $from->id)->update([$col => $into->id]);
            }
            DB::table('parties')->where('id', $into->id)->update(['pay_on' => $into->pay_on ?? $from->pay_on, 'due_note' => $into->due_note ?? $from->due_note]);
            DB::table('parties')->where('id', $from->id)->delete();
            Khata::log('merged', 'person', "$from->name into $into->name", $from);
            return Khata::ok('Merged.', [], "/parties/$into->id");
        });
    }

    public function delete(Request $r)
    {
        return Khata::save(function () use ($r) {
            $p = Khata::find('parties', (new Input($r))->id(), 'Already deleted.');
            DB::table('parties')->where('id', $p->id)->delete();
            Khata::log('deleted', 'person', $p->name, $p);
            return Khata::ok('Deleted.', [], '/parties');
        });
    }
}
