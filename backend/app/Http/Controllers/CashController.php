<?php

namespace App\Http\Controllers;

use App\Support\Customer;
use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CashController extends Controller
{
    public function day(Request $r)
    {
        $date = Input::isDate($r->query('date')) ? $r->query('date') : today()->toDateString();
        return [
            'entries' => Khata::rows(Khata::ENTRY." where e.account='cash' and e.date = ? order by e.id", [$date]),
            'summary' => Khata::rows("select case when e.category = 'sale' and e.kind = 'in' then ".Customer::RECEIPT." when e.kind = 'in' then 'other' else 'spent' end as t, sum(e.amount) as v from entries e left join sales s on s.id = e.sale_id where e.account = 'cash' and e.date = ? group by t", [$date]),
            'opening' => Khata::opening($date), 'lock' => Khata::closedUpTo(),
            'close' => Khata::one('select d.date, d.counted, d.computed, d.note, u.name as `by` from day_closes d left join users u on u.id = d.closed_by where d.date = ?', [$date]),
        ];
    }

    /** Finds lines by words, person or challan, newest first. */
    public function search(Request $r)
    {
        $q = (new Input($r))->str('q', 80);
        $like = '%'.addcslashes($q, '%_\\').'%';
        return ['rows' => $q === '' ? [] : Khata::rows(Khata::ENTRY." where e.account='cash' and (e.particulars like ? or p.name like ? or p.phone like ? or e.note like ? or s.no = ?) order by e.date desc, e.id desc limit 300", [$like, $like, $like, $like, $q])];
    }

    public function month(Request $r)
    {
        $m = (string) $r->query('m');
        if (! preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $m)) {
            $m = today()->format('Y-m');
        }
        return ['open' => Khata::opening("$m-01"), 'rows' => Khata::rows("select date, sum(case when kind='in' then amount else 0 end) as i, sum(case when kind='out' then amount else 0 end) as o
            from entries where account='cash' and date between ? and ? group by date order by date", ["$m-01", date('Y-m-t', strtotime("$m-01"))])];
    }

    public function show(int $id)
    {
        return ['entry' => Khata::one(Khata::ENTRY.' where e.id = ?', [$id]) ?? abort(404), 'lock' => Khata::closedUpTo()];
    }

    /** Money paid outside the cash book in this season. */
    public function advances()
    {
        return ['rows' => Khata::rows(Khata::ENTRY." where e.account='direct' and e.date between ? and ? order by e.date desc, e.id desc", Khata::span())];
    }

    public function save(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $date = $in->date();
        $amount = $in->amount();
        $kind = $in->str('kind');
        $account = in_array($in->str('account'), ['direct', 'old'], true) ? $in->str('account') : 'cash';
        $qty = $in->num('qty', 'Quantity');
        $pay = $in->opt('pay_type');
        if ($pay && ! in_array($pay, config('brickfield.pay_types'), true)) {
            throw new Problem('Choose a payment type from the list.');
        }
        return Khata::save(function () use ($in, $id, $date, $amount, $kind, $account, $qty, $pay) {
            $cat = DB::table('categories')->where(['id' => $in->str('category'), 'kind' => $kind])->first() ?? throw new Problem('Choose a category.');
            $old = $id ? Khata::find('entries', $id, 'This entry was already deleted.') : null;
            PayrollController::guard($old);
            if ($account === 'old' && ($old?->account !== 'old' || ! str_starts_with($cat->id, 'loan_'))) { // only old loans live outside every cash book
                throw new Problem('Choose a category.');
            }
            if ($account === 'cash' || $old?->account === 'cash') {
                Khata::checkOpen(...array_filter([$date, $old?->date]));
            }
            $saleId = null;
            if ($cat->id === 'sale' && $in->str('sale_id') !== '') {
                $sale = Khata::find('sales', $in->id('sale_id'), 'That sale was not found.');
                [$saleId, $party] = [$sale->id, $sale->customer_id];
            } else {
                $party = Khata::party($in->str('party', 120), $cat->party_type);
            }
            $text = $in->opt('particulars') ?? $cat->name;
            $row = [
                'date' => $date, 'kind' => $kind, 'account' => $account, 'category' => $cat->id, 'party_id' => $party, 'particulars' => $text, 'amount' => $amount,
                'pay_type' => $pay, 'qty' => $qty ?: null, 'unit' => $qty ? $in->opt('unit', 20) : null, 'sale_id' => $saleId, 'note' => $in->opt('note', 1000),
            ];
            $summary = Khata::day($date).": $text, ".Khata::tk($amount).($kind === 'in' ? ' received' : ' spent');
            if ($id) {
                $receipt = $kind === 'in' && $cat->id === 'sale' && ! $saleId && $party ? $old->receipt : null;
                DB::table('entries')->where('id', $id)->update($row + ['receipt' => $receipt, 'updated_at' => now()]);
                Customer::respread($old, $row);
                Khata::log('changed', 'cash entry', $summary, $old);
                return Khata::ok('Changes saved.');
            }
            DB::table('entries')->insert(Khata::stamp($row));
            Khata::log('added', 'cash entry', $summary);
            return Khata::ok(':name saved.', ['name' => $text]);
        });
    }

    public function delete(Request $r)
    {
        $files = [];
        $answer = Khata::save(function () use ($r, &$files) {
            $e = Khata::find('entries', (new Input($r))->id(), 'This entry was already deleted.');
            PayrollController::guard($e);
            if ($e->account === 'cash') {
                Khata::checkOpen($e->date);
            }
            PaymentController::releaseDocuments($e, $files);
            DB::table('entries')->where('id', $e->id)->delete();
            Khata::log('deleted', 'cash entry', Khata::day($e->date).": $e->particulars, ".Khata::tk($e->amount), $e);
            return Khata::ok('Entry deleted.', [], $e->account === 'cash' ? "/cashbook?date=$e->date" : ($e->account === 'old' ? '/payables' : '/parties'));
        });
        PaymentController::removeFiles($files);
        return $answer;
    }

    public function close(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $counted = $in->num('counted', 'Counted cash') ?? throw new Problem('Enter the cash you counted.');
        return Khata::save(function () use ($in, $date, $counted) {
            Khata::checkOpen($date);
            $book = Khata::opening(date('Y-m-d', strtotime("$date +1 day")));
            if (abs($book - $counted) >= 0.01 && ! $in->opt('note')) {
                throw new Problem('The book shows :a, but you counted :b. Correct the entries, or write a note about the difference.', ['a' => Khata::tk($book), 'b' => Khata::tk($counted)]);
            }
            DB::table('day_closes')->insert(['date' => $date, 'computed' => $book, 'counted' => $counted, 'note' => $in->opt('note'), 'closed_by' => auth()->id(), 'created_at' => now(), 'updated_at' => now()]);
            Khata::log('closed', 'day', Khata::day($date).': book '.Khata::tk($book).', counted '.Khata::tk($counted));
            return Khata::ok('Day closed.');
        });
    }

    public function reopen(Request $r)
    {
        $date = (new Input($r))->date();
        return Khata::save(function () use ($date) {
            Khata::checkOpen();
            DB::table('day_closes')->where('date', '>=', $date)->delete();
            Khata::log('reopened', 'day', Khata::day($date).' and later');
            return Khata::ok('Day reopened.');
        });
    }
}
