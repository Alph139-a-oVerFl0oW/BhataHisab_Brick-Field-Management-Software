<?php

namespace App\Http\Controllers;

use App\Support\Customer;
use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use App\Support\Sms;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Money from customers after the sale: dues collected, and advances paid before a challan. */
class ReceiptController extends Controller
{
    private const ROW = "select e.id, e.date, e.amount, e.note, e.due_before, e.particulars, e.party_id, p.name, p.phone, p.place, p.pay_on, s.no, s.id as sale_id, ".Customer::FREE.' as v
        from entries e left join parties p on p.id = e.party_id left join sales s on s.id = e.sale_id';

    /** Receipts of one kind: on one day, between two days, or found by name, phone or number. */
    public function index(Request $r)
    {
        $kind = $r->query('kind') === 'advance' ? 'advance' : 'due';
        $in = new Input($r);
        $q = $in->str('q', 80);
        $from = Input::isDate($r->query('from')) ? $r->query('from') : null;
        $to = Input::isDate($r->query('to')) ? $r->query('to') : null;
        $where = "e.kind='in' and e.category='sale' and (".Customer::RECEIPT.') = ?';
        $p = [$kind];
        if ($from) {
            $where .= ' and e.date >= ?';
            $p[] = $from;
        }
        if ($to) {
            $where .= ' and e.date <= ?';
            $p[] = $to;
        }
        if ($q !== '') {
            $where .= ' and (p.name like ? or p.phone like ? or p.place like ? or cast(e.id as char) = ? or s.no = ?)';
            $like = '%'.addcslashes($q, '%_\\').'%';
            array_push($p, $like, $like, $like, $q, $q);
        }
        return ['rows' => Khata::rows(self::ROW." where $where order by e.date desc, e.id desc limit 500", $p), 'smsReady' => Sms::ready()];
    }

    public function show(int $id)
    {
        $e = Khata::one(str_replace('e.particulars,', 'e.particulars, ('.Customer::RECEIPT.') as receipt, u.name as taken_by,', self::ROW)." left join users u on u.id = e.created_by where e.id = ? and e.kind='in' and e.category='sale'", [$id]) ?? abort(404);
        $due = $e['party_id'] ? Customer::due($e['party_id']) : 0;
        $e['challans'] = Khata::rows('select s.id, s.no, a.amount from allocations a join sales s on s.id = a.sale_id where a.entry_id = ? order by s.date, s.id', [$id]);
        if (! $e['challans'] && $e['sale_id']) {
            $e['challans'] = [['id' => $e['sale_id'], 'no' => $e['no'], 'amount' => $e['amount']]];
        }
        return ['receipt' => $e, 'due' => $due, 'mobile' => Sms::mobile($e['phone']), 'message' => $this->message($e, $e['due_before'] !== null ? max(0, $e['due_before'] - $e['amount']) : $due)];
    }

    private function message(array $e, float $due): string
    {
        return Sms::text($e['receipt'] === 'advance' ? 'advance' : 'receipt', ['name' => $e['name'] ?? '', 'amount' => Khata::num($e['amount']), 'due' => Khata::num($due), 'date' => date('d-m-Y', strtotime($e['date'])), 'no' => $e['id']]);
    }

    /** A customer pays an old due. It is one line in the cash book, set against the oldest challans first. */
    public function collect(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $amount = $in->amount('amount', 'Deposit');
        $promise = $in->str('pay_on') === '' ? null : $in->date('pay_on');
        $answer = DB::transaction(function () use ($in, $date, $amount, $promise) {
            Khata::checkOpen($date);
            $p = Khata::find('parties', $in->id('party_id'), 'Choose a customer from the list.');
            $open = Customer::open($p->id);
            $due = round(array_sum(array_column($open, 'due')), 2);
            if ($due < 0.01) {
                throw new Problem(':name owes nothing. Write this money under Advance deposits.', ['name' => $p->name]);
            }
            $id = DB::table('entries')->insertGetId(Khata::stamp(['date' => $date, 'kind' => 'in', 'category' => 'sale', 'party_id' => $p->id, 'particulars' => __('Due :name', ['name' => $p->name]), 'amount' => $amount, 'receipt' => 'due', 'due_before' => $due, 'note' => $in->opt('note', 1000)]));
            $extra = Customer::spread($id, $amount, $open);
            $left = round(max(0, $due - $amount), 2);
            DB::table('parties')->where('id', $p->id)->update(['pay_on' => $left > 0 ? $promise : null] + ($left > 0 ? [] : ['due_note' => null]) + ['updated_at' => now()]);
            Khata::log('added', 'due collection', Khata::day($date).": $p->name, ".Khata::tk($amount));
            $ok = $extra > 0 ? Khata::ok('Saved. :a more than the due was kept as an advance.', ['a' => Khata::tk($extra)]) : Khata::ok(':name paid :a. Still due: :b.', ['name' => $p->name, 'a' => Khata::tk($amount), 'b' => Khata::tk($left)]);
            return $ok + ['id' => $id, 'party' => $p->id, 'left' => $left];
        }, 3);
        return $this->finish($in, $answer);
    }

    /** Money taken before a challan is written. */
    public function deposit(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        $amount = $in->amount();
        $answer = DB::transaction(function () use ($in, $date, $amount) {
            Khata::checkOpen($date);
            $party = Khata::party($in->need('party', 'the customer’s name'), 'customer');
            if ($phone = $in->opt('phone', 30)) {
                DB::table('parties')->where('id', $party)->update(['phone' => $phone]);
            }
            $name = DB::table('parties')->where('id', $party)->value('name');
            $id = DB::table('entries')->insertGetId(Khata::stamp(['date' => $date, 'kind' => 'in', 'category' => 'sale', 'party_id' => $party, 'particulars' => __('Advance :name', ['name' => $name]), 'amount' => $amount, 'receipt' => 'advance', 'note' => $in->opt('note', 1000)]));
            Khata::log('added', 'advance deposit', Khata::day($date).": $name, ".Khata::tk($amount));
            return Khata::ok('Advance of :a from :name saved.', ['a' => Khata::tk($amount), 'name' => $name]) + ['id' => $id, 'party' => $party];
        }, 3);
        return $this->finish($in, $answer);
    }

    private function finish(Input $in, array $answer): array
    {
        $out = ['ok' => $answer['ok']];
        if ($in->str('sms') === 'on' && Sms::ready()) {
            $out = Sms::after($out, $answer['party'], $this->show($answer['id'])['message']);
        }
        return $out + ($in->str('then') === 'print' ? ['go' => "/receipts/{$answer['id']}?print=1"] : []);
    }

    /** When a customer promised to pay, and a note about the due. */
    public function promise(Request $r)
    {
        $in = new Input($r);
        $row = ['pay_on' => $in->str('pay_on') === '' ? null : $in->date('pay_on'), 'due_note' => $in->opt('due_note')];
        return Khata::save(function () use ($in, $row) {
            $p = Khata::find('parties', $in->id('party_id'), 'Person not found.');
            DB::table('parties')->where('id', $p->id)->update($row);
            Khata::log('changed', 'due promise', $p->name.($row['pay_on'] ? ', '.Khata::day($row['pay_on']) : ''));
            return Khata::ok('Saved.');
        });
    }

    /** Sets a customer's advance against what they owe. No cash moves. */
    public function settle(Request $r)
    {
        return Khata::save(function () use ($r) {
            $p = Khata::find('parties', (new Input($r))->id('party_id'), 'Person not found.');
            $used = Customer::useAdvance($p->id, Customer::open($p->id));
            if ($used < 0.01) {
                throw new Problem('There is no advance to use for this customer.');
            }
            Khata::log('changed', 'advance deposit', "$p->name: ".Khata::tk($used).' set against the due');
            return Khata::ok(':a of the advance was set against the due.', ['a' => Khata::tk($used)]);
        });
    }
}
