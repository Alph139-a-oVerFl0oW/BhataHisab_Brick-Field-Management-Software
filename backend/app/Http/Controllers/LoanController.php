<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use App\Support\Sms;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Money lent and borrowed. A debt from before this app has the account "old", so it never touches the cash book. */
class LoanController extends Controller
{
    private const CATS = ['loan_given' => 'out', 'loan_back' => 'in', 'loan_in' => 'in', 'loan_out' => 'out'];

    /** net above zero: they owe the brick field. Below zero: the brick field owes them. */
    private static function people(?int $id = null): array
    {
        $sum = fn (string $c) => "sum(case when e.category = '$c' then e.amount else 0 end)";
        return array_map(function ($p) {
            $p['net'] = round($p['gave'] - $p['back'] - $p['took'] + $p['repaid'], 2);
            return $p;
        }, Khata::rows("select p.id, p.name, p.phone, p.place, {$sum('loan_given')} as gave, {$sum('loan_back')} as back, {$sum('loan_in')} as took, {$sum('loan_out')} as repaid, max(e.date) as last
            from entries e join parties p on p.id = e.party_id where e.category in ('loan_in','loan_out','loan_given','loan_back')".($id ? ' and p.id = ?' : '').' group by p.id, p.name, p.phone, p.place order by p.name', $id ? [$id] : []));
    }

    /** What is still to be repaid to named people. */
    public static function owed(): float
    {
        return -array_sum(array_filter(array_column(self::people(), 'net'), fn ($n) => $n < 0));
    }

    public function index()
    {
        return [
            'people' => self::people(), 'sms' => $this->sms(),
            // Old lines without a name belong to nobody, so they are shown apart
            'unnamed' => Khata::rows(Khata::ENTRY." where e.category in ('loan_in','loan_out','loan_given','loan_back') and e.party_id is null order by e.date desc, e.id desc"),
        ];
    }

    public function show(int $id)
    {
        return ['person' => self::people($id)[0] ?? abort(404), 'sms' => $this->sms(),
            'rows' => Khata::rows(Khata::ENTRY." where e.category in ('loan_in','loan_out','loan_given','loan_back') and e.party_id = ? order by e.date, e.id", [$id])];
    }

    private function sms(): array
    {
        $fill = fn (string $t) => strtr($t, ['{company}' => Khata::settings()['company'], '{date}' => today()->format('d/m/Y')]);
        return ['ready' => Sms::ready(), 'theyOwe' => $fill(config('brickfield.loan_texts.they_owe')), 'weOwe' => $fill(config('brickfield.loan_texts.we_owe'))];
    }

    public function save(Request $r)
    {
        $in = new Input($r);
        $cat = $in->str('kind');
        if (! isset(self::CATS[$cat])) {
            throw new Problem('Choose what happened.');
        }
        [$date, $amount, $phone, $place] = [$in->date(), $in->amount(), $in->opt('phone', 30), $in->opt('place')];
        $account = $in->str('cash') === 'on' ? 'cash' : 'old';
        $label = $in->id('party_id') ? '' : $in->need('party', 'the name');
        return Khata::save(function () use ($in, $cat, $date, $amount, $phone, $place, $account, $label) {
            if ($account === 'cash') {
                Khata::checkOpen($date);
            }
            $id = $label === '' ? Khata::find('parties', $in->id('party_id'), 'Person not found.')->id : Khata::party($label, 'lender');
            $p = DB::table('parties')->where('id', $id)->lockForUpdate()->first();
            $has = self::people($id)[0] ?? ['gave' => 0, 'back' => 0, 'took' => 0, 'repaid' => 0];
            $left = ['loan_back' => $has['gave'] - $has['back'], 'loan_out' => $has['took'] - $has['repaid']][$cat] ?? null;
            if ($left !== null && $amount > $left + 0.001) {
                throw new Problem('Only :a of this loan is left with :name.', ['a' => Khata::tk(max(0, $left)), 'name' => $p->name]);
            }
            if ($phone || $place) {
                DB::table('parties')->where('id', $id)->update(array_filter(['phone' => $phone, 'place' => $place]) + ['updated_at' => now()]);
            }
            $name = DB::table('categories')->where('id', $cat)->value('name');
            DB::table('entries')->insert(Khata::stamp(['date' => $date, 'kind' => self::CATS[$cat], 'account' => $account, 'category' => $cat, 'party_id' => $id, 'particulars' => $in->opt('note') ?? "$p->name, ".__($name), 'amount' => $amount]));
            Khata::log('added', 'loan', Khata::day($date).": $p->name, $name, ".Khata::tk($amount));
            return Khata::ok(':name saved.', ['name' => $p->name]);
        });
    }

    /** Phone and address of a person who has a loan. */
    public function person(Request $r)
    {
        $in = new Input($r);
        $row = ['phone' => $in->opt('phone', 30), 'place' => $in->opt('place'), 'updated_at' => now()];
        return Khata::save(function () use ($in, $row) {
            $p = Khata::find('parties', $in->id(), 'Person not found.');
            self::people($p->id) ?: throw new Problem('Person not found.');
            DB::table('parties')->where('id', $p->id)->update($row);
            Khata::log('changed', 'person', $p->name, $p);
            return Khata::ok(':name saved.', ['name' => $p->name]);
        });
    }

    public function message(Request $r)
    {
        $in = new Input($r);
        $text = $in->need('message', 'the message', 500);
        $p = self::people($in->id() ?? -1)[0] ?? throw new Problem('Person not found.');
        if (! Sms::ready()) {
            throw new Problem('SMS is not connected yet. Add SMS_API_KEY to the backend .env file.');
        }
        if (! Sms::send($p['id'], $p['phone'], $text)) {
            throw new Problem('The SMS could not be sent. Check the phone number and the SMS balance.');
        }
        return Khata::ok('SMS sent.');
    }
}
