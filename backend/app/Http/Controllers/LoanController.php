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
    public static function people(?int $id = null): array
    {
        $sum = fn (string $c) => "sum(case when e.category = '$c' then e.amount else 0 end)";
        return array_map(function ($p) {
            $p['net'] = round($p['gave'] - $p['back'] - $p['took'] + $p['repaid'], 2);
            return $p;
        }, Khata::rows("select p.id, p.name, p.phone, p.place, {$sum('loan_given')} as gave, {$sum('loan_back')} as back, {$sum('loan_in')} as took, {$sum('loan_out')} as repaid, max(e.date) as last, max(l.return_on) as return_on
            from entries e join parties p on p.id = e.party_id left join loan_details l on l.entry_id = e.id where e.category in ('loan_in','loan_out','loan_given','loan_back')".($id ? ' and p.id = ?' : '').' group by p.id, p.name, p.phone, p.place order by p.name', $id ? [$id] : []));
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
            'rows' => Khata::rows('select e.id, e.date, e.kind, e.account, e.category, e.particulars, e.amount, l.return_on, l.witness1, l.witness2, u.name as `by` from entries e left join loan_details l on l.entry_id = e.id left join users u on u.id = e.created_by
                where e.category in (\'loan_in\',\'loan_out\',\'loan_given\',\'loan_back\') and e.party_id = ? order by e.date, e.id', [$id])];
    }

    private function sms(): array
    {
        $fill = fn (string $t) => strtr($t, ['{company}' => Khata::settings()['company'], '{date}' => today()->format('d/m/Y')]);
        return ['ready' => Sms::ready()] + array_map($fill, config('brickfield.loan_texts'));
    }

    /** Money given, taken or paid back; or a correction of such a line. */
    public function save(Request $r)
    {
        $in = new Input($r);
        $cat = $in->str('kind');
        if (! isset(self::CATS[$cat])) {
            throw new Problem('Choose what happened.');
        }
        $entry = $in->id();
        [$date, $amount, $phone, $place] = [$in->date(), $in->amount(), $in->opt('phone', 30), $in->opt('place')];
        $new = $cat === 'loan_given' || $cat === 'loan_in';
        $more = ['return_on' => $new && $in->str('return_on') !== '' ? $in->date('return_on') : null, 'witness1' => $new ? $in->opt('witness1', 120) : null, 'witness2' => $new ? $in->opt('witness2', 120) : null];
        if ($more['return_on'] && $more['return_on'] < $date) {
            throw new Problem('The repayment date can’t be before the date of the entry.');
        }
        $account = $in->str('cash') === 'on' ? 'cash' : 'old';
        $label = $in->id('party_id') || $entry ? '' : $in->need('party', 'the name');
        $answer = DB::transaction(function () use ($in, $entry, $cat, $date, $amount, $phone, $place, $more, $account, $label) {
            $old = $entry ? Khata::find('entries', $entry, 'This entry was already deleted.') : null;
            if ($old && $old->category !== $cat) {
                throw new Problem('This entry was just changed. Look at the list again.');
            }
            $days = array_filter([$account === 'cash' ? $date : null, $old?->account === 'cash' ? $old->date : null]);
            if ($days) {
                Khata::checkOpen(...array_values($days));
            }
            $id = $old ? $old->party_id : ($label === '' ? Khata::find('parties', $in->id('party_id'), 'Person not found.')->id : Khata::party($label, 'lender'));
            $p = Khata::find('parties', $id, 'Person not found.');
            if ($phone || $place) {
                DB::table('parties')->where('id', $id)->update(array_filter(['phone' => $phone, 'place' => $place]) + ['updated_at' => now()]);
            }
            $name = DB::table('categories')->where('id', $cat)->value('name');
            $row = ['date' => $date, 'account' => $account === 'old' && $old?->account === 'direct' ? 'direct' : $account, 'particulars' => $in->opt('note') ?? "$p->name, ".__($name), 'amount' => $amount];
            if ($old) {
                DB::table('entries')->where('id', $old->id)->update($row + ['updated_at' => now()]);
            } else {
                $entry = DB::table('entries')->insertGetId(Khata::stamp($row + ['kind' => self::CATS[$cat], 'category' => $cat, 'party_id' => $id]));
            }
            array_filter($more) ? DB::table('loan_details')->updateOrInsert(['entry_id' => $entry], $more + ['updated_at' => now()]) : DB::table('loan_details')->where('entry_id', $entry)->delete();
            $this->check($id, $p->name);
            Khata::log($old ? 'changed' : 'added', 'loan', Khata::day($date).": $p->name, $name, ".Khata::tk($amount), $old);
            return ['party' => $id] + Khata::ok(':name saved.', ['name' => $p->name]);
        }, 3);
        $out = ['ok' => $answer['ok']];
        if ($in->str('sms') === 'on' && Sms::ready() && $text = $in->opt('message', 500)) {
            $out = Sms::after($out, $answer['party'], $text);
        }
        return $out;
    }

    /** Nobody can pay back more than was given. */
    private function check(int $party, string $name): void
    {
        $h = self::people($party)[0] ?? null;
        foreach ($h ? [['gave', 'back'], ['took', 'repaid']] : [] as [$given, $back]) {
            if ($h[$back] > $h[$given] + 0.001) {
                throw new Problem('That is more than what is left with :name. Paid back would be :a of :b.', ['name' => $name, 'a' => Khata::tk($h[$back]), 'b' => Khata::tk($h[$given])]);
            }
        }
    }

    public function delete(Request $r)
    {
        return Khata::save(function () use ($r) {
            $e = Khata::find('entries', (new Input($r))->id(), 'This entry was already deleted.');
            if (! isset(self::CATS[$e->category]) || ! $e->party_id) {
                throw new Problem('This entry was already deleted.');
            }
            if ($e->account === 'cash') {
                Khata::checkOpen($e->date);
            }
            DB::table('entries')->where('id', $e->id)->delete();
            $this->check($e->party_id, DB::table('parties')->where('id', $e->party_id)->value('name'));
            Khata::log('deleted', 'loan', Khata::day($e->date).": $e->particulars, ".Khata::tk($e->amount), $e);
            return Khata::ok('Entry deleted.', [], self::people($e->party_id) ? null : '/payables');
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

    /** One message to one person, or the usual text to everyone who is ticked. */
    public function message(Request $r)
    {
        $in = new Input($r);
        if (! Sms::ready()) {
            throw new Problem('SMS is not connected yet. Add SMS_API_KEY to the backend .env file.');
        }
        $ids = array_values(array_unique(array_filter(array_map('intval', $in->list('item_id')))));
        if (! $ids) {
            $text = $in->need('message', 'the message', 500);
            $p = self::people($in->id() ?? -1)[0] ?? throw new Problem('Person not found.');
            if (! Sms::send($p['id'], $p['phone'], $text)) {
                throw new Problem('The SMS could not be sent. Check the phone number and the SMS balance.');
            }
            return Khata::ok('SMS sent.');
        }
        $texts = $this->sms();
        $sent = 0;
        foreach (array_filter(self::people(), fn ($p) => in_array($p['id'], $ids, true) && abs($p['net']) >= 0.01) as $p) {
            $sent += (int) Sms::send($p['id'], $p['phone'], strtr($texts[$p['net'] < 0 ? 'weOwe' : 'theyOwe'], ['{name}' => $p['name'], '{amount}' => Khata::num(abs($p['net']))]));
        }
        return $sent ? Khata::ok('SMS sent to :n people.', ['n' => $sent]) : throw new Problem('The SMS could not be sent. Check the phone number and the SMS balance.');
    }
}
