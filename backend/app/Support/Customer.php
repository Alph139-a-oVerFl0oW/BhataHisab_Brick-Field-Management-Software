<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/** What a customer owes, and money they paid that is not set against a challan yet. */
class Customer
{
    /** Why a customer's money came in. Older entries have no mark, so it is worked out from the challan. */
    public const RECEIPT = "case when e.receipt is not null then e.receipt when e.sale_id is null then 'advance' when s.date = e.date then 'sale' else 'due' end";

    /** Part of an entry that is not set against any challan. */
    public const FREE = 'e.amount - coalesce((select sum(amount) from allocations where entry_id = e.id), 0)';

    /** Challans that are not fully paid, oldest first. */
    public static function open(int $id): array
    {
        return array_values(array_filter(Khata::rows('select s.id, s.no, s.date, s.total - '.Khata::SALE_PAID.' as due from sales s where s.customer_id = ? order by s.opening desc, s.date, s.id', [$id]), fn ($s) => $s['due'] >= 0.01));
    }

    public static function due(int $id): float
    {
        return round(array_sum(array_column(self::open($id), 'due')), 2);
    }

    /** Advance in hand for one customer, or for all of them by id. */
    public static function advances(?int $id = null): array
    {
        $rows = Khata::rows("select e.party_id, sum(".self::FREE.") as v from entries e where e.kind='in' and e.category='sale' and e.sale_id is null and e.party_id is not null".($id ? ' and e.party_id = ?' : '').' group by e.party_id having v >= 0.01', $id ? [$id] : []);
        return array_column($rows, 'v', 'party_id');
    }

    /** Sets a receipt against challans, oldest first. Returns what is left over. */
    public static function spread(int $entry, float $amount, array $sales): float
    {
        foreach ($sales as $s) {
            $part = round(min($amount, $s['due']), 2);
            if ($part < 0.01) {
                continue;
            }
            DB::table('allocations')->insert(['entry_id' => $entry, 'sale_id' => $s['id'], 'amount' => $part, 'created_at' => now(), 'updated_at' => now()]);
            $amount = round($amount - $part, 2);
        }
        return $amount;
    }

    /** After a receipt is corrected: the same challans stay paid as far as the new amount allows. */
    public static function respread(object $old, array $new): void
    {
        $parts = DB::table('allocations')->where('entry_id', $old->id)->orderBy('id')->get();
        $still = $new['kind'] === 'in' && $new['category'] === 'sale' && ! $new['sale_id'] && $new['party_id'];
        if ($still && $new['party_id'] === $old->party_id && $new['amount'] == $old->amount) {
            return;
        }
        DB::table('allocations')->where('entry_id', $old->id)->delete();
        if (! $still) {
            return;
        }
        $left = (float) $new['amount'];
        if ($new['party_id'] === $old->party_id) {
            $left = self::spread($old->id, $left, $parts->map(fn ($a) => ['id' => $a->sale_id, 'due' => (float) $a->amount])->all());
        }
        if ($old->receipt === 'due' && $left >= 0.01) {
            self::spread($old->id, $left, self::open($new['party_id']));
        }
    }

    /** Uses the customer's advance for these challans. Returns how much was used. */
    public static function useAdvance(int $party, array $sales): float
    {
        $used = 0;
        DB::table('parties')->where('id', $party)->lockForUpdate()->first();
        $free = Khata::rows("select e.id, ".self::FREE." as v from entries e where e.kind='in' and e.category='sale' and e.sale_id is null and e.party_id = ? order by e.date, e.id", [$party]);
        foreach ($free as $e) {
            if ($e['v'] < 0.01) {
                continue;
            }
            $left = self::spread($e['id'], $e['v'], $sales);
            $used += $e['v'] - $left;
            foreach ($sales as $i => $s) { // what this receipt has just covered
                $take = min($e['v'], $s['due']);
                $sales[$i]['due'] = round($s['due'] - $take, 2);
                $e['v'] = round($e['v'] - $take, 2);
            }
        }
        return round($used, 2);
    }
}
