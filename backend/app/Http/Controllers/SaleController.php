<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SaleController extends Controller
{
    public function index()
    {
        return ['rows' => Khata::rows('select s.id, s.no, s.date, s.total, s.area, p.name as customer, p.phone, (select sum(qty) from sale_items where sale_id = s.id) as qty, coalesce((select sum(i.qty) from delivery_items i join deliveries d on d.id = i.delivery_id where d.sale_id = s.id),0) as delivered, '.Khata::SALE_PAID.' as paid
            from sales s join parties p on p.id = s.customer_id where (s.date between ? and ?) or s.total > '.Khata::SALE_PAID.' order by s.date desc, s.id desc', Khata::span()), 'from' => Khata::span()[0], 'to' => Khata::span()[1]];
    }

    public function next()
    {
        return ['no' => (string) ((int) Khata::value("select max(cast(no as unsigned)) as v from sales where no regexp '^[0-9]{1,9}$'") + 1), 'date' => today()->toDateString()];
    }

    public function show(int $id)
    {
        $s = Khata::one('select s.*, p.name, p.type, p.phone from sales s join parties p on p.id = s.customer_id where s.id = ?', [$id]) ?? abort(404);
        $s['items'] = Khata::rows('select type, qty, rate from sale_items where sale_id = ? order by id', [$id]);
        return ['sale' => $s, 'deliveries' => FieldController::deliveries('d.sale_id = ?', [$id]), 'payments' => Khata::rows('select id, date, amount, kind from entries where sale_id = ? order by date, id', [$id])];
    }

    public function save(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $date = $in->date();
        $no = $in->need('no', 'the challan number', 40);
        [$types, $qtys, $rates] = [$in->list('item_type'), $in->list('item_qty'), $in->list('item_rate')];
        $items = [];
        $goods = 0;
        foreach ($types as $i => $type) {
            $q = round(Input::number((string) ($qtys[$i] ?? ''), 'Quantity') ?? 0);
            $rate = Input::number((string) ($rates[$i] ?? ''), 'Rate') ?? 0;
            if ($q > 0) {
                $items[] = ['type' => mb_substr(trim((string) $type), 0, 60) ?: 'Not graded', 'qty' => $q, 'rate' => $rate];
                $goods += $q / 1000 * $rate;
            }
        }
        $transport = $in->num('transport', 'Transport') ?? 0;
        $discount = $in->num('discount', 'Discount') ?? 0;
        $total = $goods > 0 ? round($goods + $transport - $discount, 2) : ($in->num('total', 'Total') ?? 0);
        if ($total <= 0) {
            throw new Problem('Enter the bricks and rate, or a total amount.');
        }
        $paid = $id ? 0 : round($in->num('paid', 'Paid now') ?? 0, 2);
        if ($paid > $total) {
            throw new Problem('Paid now is more than the total.');
        }
        return Khata::save(function () use ($in, $id, $date, $no, $items, $transport, $discount, $total, $paid) {
            if ($paid > 0) {
                Khata::checkOpen($date);
            }
            $customer = Khata::party($in->need('party', 'the customer’s name'), 'customer');
            if ($phone = $in->opt('phone', 30)) {
                DB::table('parties')->where('id', $customer)->update(['phone' => $phone]);
            }
            $row = ['no' => $no, 'date' => $date, 'customer_id' => $customer, 'transport' => $transport, 'discount' => $discount, 'total' => $total,
                'area' => $in->opt('area', 80), 'vehicle' => $in->opt('vehicle', 60), 'address' => $in->opt('address'), 'note' => $in->opt('note', 1000)];
            if ($id) {
                $old = Khata::find('sales', $id, 'Sale not found.');
                $old->items = DB::table('sale_items')->where('sale_id', $id)->get(['type', 'qty', 'rate']);
                DB::table('sales')->where('id', $id)->update($row + ['updated_at' => now()]);
                DB::table('sale_items')->where('sale_id', $id)->delete();
                DB::table('entries')->where('sale_id', $id)->update(['party_id' => $customer]);
                Khata::log('changed', 'sale', "Challan $no, ".Khata::tk($total), $old);
            } else {
                $id = DB::table('sales')->insertGetId(Khata::stamp($row));
                if ($paid > 0) {
                    $name = DB::table('parties')->where('id', $customer)->value('name');
                    DB::table('entries')->insert(Khata::stamp(['date' => $date, 'kind' => 'in', 'category' => 'sale', 'party_id' => $customer, 'particulars' => "Sale $no $name", 'amount' => $paid, 'sale_id' => $id]));
                }
                Khata::log('added', 'sale', "Challan $no, ".Khata::tk($total).', '.Khata::tk($paid).' paid');
            }
            DB::table('sale_items')->insert(array_map(fn ($x) => $x + ['sale_id' => $id], $items));
            foreach (FieldController::left($id) as $type => $n) {
                if ($n < 0) {
                    throw new Problem('More :name bricks are already delivered than this sale now has. Change the delivery first.', ['name' => __($type)]);
                }
            }
            if ($in->str('delivered') === 'on') {
                FieldController::deliver($id, $date, FieldController::left($id), $row['vehicle']);
            }
            return Khata::ok('Sale saved.', [], "/sales/$id");
        });
    }

    public function delete(Request $r)
    {
        return Khata::save(function () use ($r) {
            $s = Khata::find('sales', (new Input($r))->id(), 'Sale not found.');
            if (DB::table('entries')->where('sale_id', $s->id)->exists()) {
                throw new Problem('This sale has payments in the cash book. Delete those first.');
            }
            DB::table('sales')->where('id', $s->id)->delete();
            Khata::log('deleted', 'sale', "Challan $s->no, ".Khata::tk($s->total), $s);
            return Khata::ok('Sale deleted.', [], '/sales');
        });
    }
}
