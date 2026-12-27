<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Monthly salaries. Money a person already took from the salary of the month is counted, so nobody is paid twice. */
class PayrollController extends Controller
{
    private const DAYS = 30; // one absent day is a thirtieth of the salary

    private const BANK = ['method', 'bank_name', 'bank_branch', 'account_name', 'account_no'];

    /** Cash, or a bank account to send the salary to. */
    private static function method(Input $in): array
    {
        if ($in->str('method') !== 'bank') {
            return ['method' => null]; // a bank account written before is kept for later
        }
        return ['method' => 'bank', 'bank_name' => $in->need('bank_name', 'the name of the bank'), 'bank_branch' => $in->opt('bank_branch', 120), 'account_name' => $in->opt('account_name', 120), 'account_no' => $in->need('account_no', 'the bank account number', 60)];
    }

    private static function month(mixed $m): string
    {
        return is_string($m) && preg_match('/^20\d\d-(0[1-9]|1[0-2])$/', $m) ? $m : today()->format('Y-m');
    }

    /** Salary entries that no paid month has counted yet. Money given after the last salary was paid belongs to the next one. */
    private static function free(int $party, string $month, ?string $last)
    {
        return DB::table('entries')->where(['party_id' => $party, 'category' => 'salary', 'kind' => 'out'])->whereNull('payslip_id')->whereBetween('date', [($last ?? $month).'-01', date('Y-m-t', strtotime("$month-01"))]);
    }

    /** Everyone on the payroll of a month, with the salary worked out. */
    private static function rows(string $month, ?array $ids = null): array
    {
        $rows = Khata::rows("select p.id, p.name, p.phone, ps.designation as job, ps.base as salary, ps.start_month, ps.active, s.id as slip, s.designation, s.base, coalesce(s.absent, 0) as absent, coalesce(s.bonus, 0) as bonus, coalesce(s.cut, 0) as cut, s.note, s.taken, s.paid, coalesce(s.carry, 0) as carry, ".implode(', ', array_map(fn ($c) => "case when s.paid_on is null then ps.$c else s.$c end as $c", self::BANK)).", s.paid_on, u.name as paid_by
            from payroll_staff ps join parties p on p.id = ps.party_id left join payslips s on s.party_id = p.id and s.month = ? left join users u on u.id = s.paid_by
            where (s.id is not null or (ps.active = 1 and ps.start_month <= ?))".($ids === null ? '' : ' and p.id in ('.Khata::marks($ids ?: [0]).')').' order by p.name', [$month, $month, ...($ids === null ? [] : ($ids ?: [0]))]);
        return array_map(function ($r) use ($month) {
            if (! $r['paid_on']) {
                $last = DB::table('payslips')->where('party_id', $r['id'])->where('month', '<', $month)->whereNotNull('paid_on')->orderByDesc('month')->first(['month', 'carry']);
                [$r['base'], $r['designation']] = [$r['salary'], $r['job']];
                $r['taken'] = round((float) self::free($r['id'], $month, $last?->month)->sum('amount') + (float) ($last->carry ?? 0), 2);
            }
            $r['absent_cut'] = round($r['base'] / self::DAYS * $r['absent'], 0);
            $r['net'] = round($r['base'] + $r['bonus'] - $r['absent_cut'] - $r['cut'], 2);
            $r['left'] = $r['paid_on'] ? 0.0 : max(0.0, round($r['net'] - $r['taken'], 2));
            $r['ahead'] = max(0.0, round($r['taken'] - $r['net'], 2));
            unset($r['job'], $r['carry']);
            return $r;
        }, $rows);
    }

    public function index(Request $r)
    {
        $month = self::month($r->query('month'));
        $ids = $r->query('ids');
        $ids = is_string($ids) && $ids !== '' ? array_values(array_filter(array_map('intval', explode(',', $ids)))) : null;
        return ['month' => $month, 'rows' => self::rows($month, $ids),
            'gone' => Khata::rows('select p.id, p.name, ps.designation, ps.base, ps.base as salary, ps.start_month, ps.active, p.phone, ps.'.implode(', ps.', self::BANK).' from payroll_staff ps join parties p on p.id = ps.party_id where ps.active = 0 order by p.name')];
    }

    /** Puts a person on the payroll, or changes the salary from now on. Paid months keep their figures. */
    public function staff(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $row = ['designation' => $in->opt('designation', 120), 'base' => $in->amount('base', 'Monthly salary'), 'start_month' => self::month($in->str('start_month')), 'updated_at' => now()] + self::method($in);
        $label = $id ? '' : $in->need('party', 'a name');
        return Khata::save(function () use ($in, $id, $row, $label) {
            $party = Khata::find('parties', $id ?? Khata::party($label, 'staff'), 'Person not found.');
            $old = DB::table('payroll_staff')->where('party_id', $party->id)->first();
            if (! $id && $old) {
                throw new Problem(':name is already on the payroll.', ['name' => $party->name]);
            }
            if ($phone = $in->opt('phone', 30)) {
                DB::table('parties')->where('id', $party->id)->update(['phone' => $phone, 'updated_at' => now()]);
            }
            $old ? DB::table('payroll_staff')->where('id', $old->id)->update($row + ['active' => $in->str('active') === 'on']) : DB::table('payroll_staff')->insert($row + ['party_id' => $party->id, 'created_by' => auth()->id(), 'created_at' => now()]);
            Khata::log($old ? 'changed' : 'added', 'payroll', "$party->name, ".Khata::tk($row['base']), $old);
            return Khata::ok(':name saved.', ['name' => $party->name]);
        });
    }

    private static function one(int $party, string $month): array
    {
        DB::table('payroll_staff')->where('party_id', $party)->lockForUpdate()->first(); // two people cannot pay the same salary at once
        return self::rows($month, [$party])[0] ?? throw new Problem('Person not found.');
    }

    private static function slip(int $party, string $month, array $row): int
    {
        DB::table('payslips')->updateOrInsert(['party_id' => $party, 'month' => $month], $row + ['updated_at' => now()]);
        return DB::table('payslips')->where(['party_id' => $party, 'month' => $month])->value('id');
    }

    /** Absent days, bonus and other cuts of one month, and how this person is paid from now on. */
    public function edit(Request $r)
    {
        $in = new Input($r);
        $month = self::month($in->str('month'));
        $row = ['absent' => $in->num('absent', 'Absent days') ?? 0, 'bonus' => round($in->num('bonus', 'Bonus') ?? 0, 2), 'cut' => round($in->num('cut', 'Deduction') ?? 0, 2), 'note' => $in->opt('note')];
        if ($row['absent'] > self::DAYS) {
            throw new Problem('Absent days can’t be more than 30.');
        }
        $method = self::method($in);
        return Khata::save(function () use ($in, $month, $row, $method) {
            $p = self::one($in->id() ?? 0, $month);
            if ($p['paid_on']) {
                throw new Problem('This salary is already paid. Undo the tick first.');
            }
            self::slip($p['id'], $month, $row);
            DB::table('payroll_staff')->where('party_id', $p['id'])->update($method + ['updated_at' => now()]);
            if (self::one($p['id'], $month)['net'] < 0) {
                throw new Problem('The cuts are more than the salary.');
            }
            Khata::log('changed', 'payroll', "$p[name], $month");
            return Khata::ok(':name saved.', ['name' => $p['name']]);
        });
    }

    /** The CEO ticks who was paid. What is still left goes into the cash book, or is written as paid by the owner directly. */
    public function pay(Request $r)
    {
        $in = new Input($r);
        $month = self::month($in->str('month'));
        $date = $in->date();
        $account = $in->str('cash') === 'on' ? 'cash' : 'direct';
        $ids = array_values(array_unique(array_filter(array_map('intval', $in->list('item_id')))));
        if (! $ids) {
            throw new Problem('Tick at least one person.');
        }
        return Khata::save(function () use ($r, $ids, $month, $date, $account) {
            sort($ids);
            $sum = 0;
            foreach ($ids as $id) {
                $p = self::one($id, $month);
                if ($p['paid_on']) {
                    continue; // ticked by someone else a moment ago
                }
                if (DB::table('payslips')->where('party_id', $id)->where('month', '>', $month)->whereNotNull('paid_on')->exists()) {
                    throw new Problem('A later month of :name is already paid. Undo that tick first.', ['name' => $p['name']]);
                }
                $last = DB::table('payslips')->where('party_id', $id)->where('month', '<', $month)->whereNotNull('paid_on')->max('month');
                $slip = self::slip($id, $month, ['designation' => $p['designation'], 'base' => $p['base'], 'taken' => $p['taken'], 'paid' => $p['left'], 'carry' => $p['ahead'], 'paid_on' => $date, 'paid_by' => $r->user()->id] + array_intersect_key($p, array_flip(self::BANK)));
                self::free($id, $month, $last)->update(['payslip_id' => $slip]);
                if ($p['left'] > 0) {
                    $from = $p['method'] === 'bank' ? 'direct' : $account; // a bank transfer does not come out of the cash in hand
                    if ($from === 'cash') {
                        Khata::checkOpen($date);
                    }
                    DB::table('entries')->insert(Khata::stamp(['date' => $date, 'kind' => 'out', 'account' => $from, 'category' => 'salary', 'party_id' => $id, 'particulars' => "$p[name], ".__('Salary').' '.Khata::say(':m', ['m' => date('M Y', strtotime("$month-01"))]), 'amount' => $p['left'], 'pay_type' => 'salary', 'source' => 'payroll', 'payslip_id' => $slip]));
                }
                $sum += $p['left'];
                Khata::log('paid', 'payroll', "$p[name], $month, ".Khata::tk($p['left']));
            }
            return Khata::ok('Ticked as paid: :a.', ['a' => Khata::tk($sum)]);
        });
    }

    /** Takes the tick back, and the payment that came with it. */
    public function undo(Request $r)
    {
        $in = new Input($r);
        $month = self::month($in->str('month'));
        return Khata::save(function () use ($in, $month) {
            $p = self::one($in->id() ?? 0, $month);
            if (! $p['paid_on']) {
                throw new Problem('Already undone.');
            }
            if (DB::table('payslips')->where('party_id', $p['id'])->where('month', '>', $month)->whereNotNull('paid_on')->exists()) {
                throw new Problem('A later month of :name is already paid. Undo that tick first.', ['name' => $p['name']]);
            }
            $own = DB::table('entries')->where(['payslip_id' => $p['slip'], 'source' => 'payroll'])->first();
            if ($own?->account === 'cash') {
                Khata::checkOpen($own->date);
            }
            $own && DB::table('entries')->where('id', $own->id)->delete();
            DB::table('entries')->where('payslip_id', $p['slip'])->update(['payslip_id' => null]);
            DB::table('payslips')->where('id', $p['slip'])->update(['paid_on' => null, 'paid_by' => null, 'paid' => null, 'taken' => null, 'carry' => 0, 'base' => null, 'designation' => null, 'updated_at' => now()]);
            Khata::log('changed', 'payroll', "$p[name], $month: not paid", $own);
            return Khata::ok('The tick is taken back.');
        });
    }

    /** Money that a paid salary has counted stays as it is until the tick is taken back. */
    public static function guard(?object $entry): void
    {
        if ($entry?->payslip_id ?? null) {
            throw new Problem('This money belongs to a paid salary. Undo the tick in Payroll first.');
        }
    }
}
