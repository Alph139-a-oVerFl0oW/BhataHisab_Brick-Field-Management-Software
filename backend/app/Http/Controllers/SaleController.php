<?php

namespace App\Http\Controllers;

use App\Support\Customer;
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

    /** Challan lists: one day, bricks not delivered yet, money due, or everything. Twenty on a page, with totals of the whole list. */
    public function challans(Request $r)
    {
        $in = new Input($r);
        $list = $in->str('list', 10);
        $today = today()->toDateString();
        $from = Input::isDate($r->query('from')) ? $r->query('from') : null;
        $to = Input::isDate($r->query('to')) ? $r->query('to') : null;
        if ($list === 'today') {
            $from ??= $today;
            $to = $from;
        }
        // Dues from before the app are no challans. They are only listed with the money that is due.
        [$where, $p] = [$list === 'due' ? '1=1' : 's.opening = 0', []];
        foreach ([['s.date >= ?', $from], ['s.date <= ?', $to]] as [$sql, $d]) {
            if ($d) {
                $where .= " and $sql";
                $p[] = $d;
            }
        }
        if (($q = $in->str('q', 80)) !== '') {
            $like = '%'.addcslashes(strtr($q, array_combine(['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'], range('0', '9'))), '%_\\').'%';
            $raw = '%'.addcslashes($q, '%_\\').'%';
            $where .= ' and (s.no like ? or p.name like ? or p.phone like ? or s.address like ? or s.area like ?)';
            array_push($p, $like, $raw, $like, $raw, $raw);
        }
        $base = 'select s.id, s.no, s.date, s.customer_id, p.name as customer, p.phone, s.address, s.area, s.transport, s.discount, s.total, s.deliver_on, '.Khata::SALE_QTY.' as qty, '.Khata::SALE_GONE.' as delivered, '.Khata::SALE_PAID." as paid from sales s join parties p on p.id = s.customer_id where $where";
        $more = ['waiting' => ' where x.qty > x.delivered', 'due' => ' where x.total - x.paid >= 0.01'][$list] ?? '';
        $sum = Khata::one("select count(*) as n, coalesce(sum(qty),0) as qty, coalesce(sum(delivered),0) as delivered, coalesce(sum(total),0) as total, coalesce(sum(paid),0) as paid, coalesce(sum(greatest(total - paid,0)),0) as due, coalesce(sum(transport),0) as transport, coalesce(sum(discount),0) as discount from ($base) x$more", $p);
        $pages = max(1, (int) ceil($sum['n'] / 20));
        $page = min($pages, max(1, (int) $r->query('page')));
        $rows = Khata::rows("select * from ($base) x$more order by x.date desc, x.id desc limit 20 offset ".(20 * ($page - 1)), $p);
        $items = [];
        if ($rows) {
            foreach (Khata::rows('select sale_id, type, qty, rate from sale_items where sale_id in ('.Khata::marks($rows).') order by id', array_column($rows, 'id')) as $i) {
                $items[$i['sale_id']][] = $i;
            }
        }
        return [
            'rows' => array_map(fn ($s) => $s + ['items' => $items[$s['id']] ?? []], $rows), 'sum' => $sum, 'page' => $page, 'pages' => $pages, 'from' => $from, 'to' => $to,
            'types' => Khata::rows("select i.type, sum(i.qty) as qty, sum(i.qty * i.rate / 1000) as amount from sale_items i join (select x.id from ($base) x$more) y on y.id = i.sale_id group by i.type order by amount desc", $p),
        ];
    }

    public function next()
    {
        return ['no' => (string) ((int) Khata::value("select max(cast(no as unsigned)) as v from sales where no regexp '^[0-9]{1,9}$'") + 1), 'date' => today()->toDateString()];
    }

    public function show(int $id)
    {
        $s = Khata::one('select s.*, p.name, p.type, p.phone from sales s join parties p on p.id = s.customer_id where s.id = ?', [$id]) ?? abort(404);
        $s['items'] = Khata::rows('select type, qty, rate from sale_items where sale_id = ? order by id', [$id]);
        return ['sale' => $s, 'deliveries' => FieldController::deliveries('d.sale_id = ?', [$id]), 'payments' => Khata::rows("select id, date, amount, kind, null as receipt from entries where sale_id = ? union all select e.id, e.date, a.amount, 'in', ".str_replace('s.date', 'null', Customer::RECEIPT).' from allocations a join entries e on e.id = a.entry_id left join sales s on s.id = e.sale_id where a.sale_id = ? order by date, id', [$id, $id]),
            'advance' => Customer::advances($s['customer_id'])[$s['customer_id']] ?? 0];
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
        // The website sends these two since December 2026. Without them the saved dates stay.
        $deliverOn = $in->str('deliver_on') === '' ? null : $in->date('deliver_on');
        $payOn = $in->str('pay_on') === '' ? null : $in->date('pay_on');
        return Khata::save(function () use ($r, $in, $id, $date, $no, $items, $transport, $discount, $total, $paid, $deliverOn, $payOn) {
            if ($paid > 0) {
                Khata::checkOpen($date);
            }
            $customer = Khata::party($in->need('party', 'the customer’s name'), 'customer');
            if ($phone = $in->opt('phone', 30)) {
                DB::table('parties')->where('id', $customer)->update(['phone' => $phone]);
            }
            $row = ['no' => $no, 'date' => $date, 'customer_id' => $customer, 'transport' => $transport, 'discount' => $discount, 'total' => $total,
                'area' => $in->opt('area', 80), 'vehicle' => $in->opt('vehicle', 60), 'address' => $in->opt('address'), 'note' => $in->opt('note', 1000)] + ($r->has('deliver_on') ? ['deliver_on' => $deliverOn] : []);
            if ($id) {
                $old = Khata::find('sales', $id, 'Sale not found.');
                $old->items = DB::table('sale_items')->where('sale_id', $id)->get(['type', 'qty', 'rate']);
                DB::table('sales')->where('id', $id)->update($row + ['updated_at' => now()]);
                DB::table('sale_items')->where('sale_id', $id)->delete();
                DB::table('entries')->where('sale_id', $id)->update(['party_id' => $customer]);
                if ($old->customer_id !== $customer) { // another person's money can't pay this challan
                    DB::table('allocations')->where('sale_id', $id)->delete();
                }
                Khata::log('changed', 'sale', "Challan $no, ".Khata::tk($total), $old);
            } else {
                $id = DB::table('sales')->insertGetId(Khata::stamp($row));
                if ($paid > 0) {
                    $name = DB::table('parties')->where('id', $customer)->value('name');
                    DB::table('entries')->insert(Khata::stamp(['date' => $date, 'kind' => 'in', 'category' => 'sale', 'party_id' => $customer, 'particulars' => __('Sale :no :name', ['no' => $no, 'name' => $name]), 'amount' => $paid, 'sale_id' => $id]));
                }
                if ($in->str('use_advance') === 'on' && $total > $paid) {
                    Customer::useAdvance($customer, [['id' => $id, 'due' => round($total - $paid, 2)]]);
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
            if (! array_filter(FieldController::left($id), fn ($n) => $n > 0)) {
                DB::table('sales')->where('id', $id)->update(['deliver_on' => null]);
            }
            if ($payOn && Customer::due($customer) >= 0.01) {
                DB::table('parties')->where('id', $customer)->update(['pay_on' => $payOn]);
            }
            return Khata::ok('Sale saved.', [], $in->str('then') === 'print' ? "/sales/$id?print=1" : ($in->str('then') === 'new' ? "/sales/new?saved=$id" : "/sales/$id"));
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
