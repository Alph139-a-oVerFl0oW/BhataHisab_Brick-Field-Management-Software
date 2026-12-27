<?php

namespace App\Support;

use Closure;
use Illuminate\Support\Facades\DB;

/** Shared rules of the book: reading rows, balances, closed days, people and the activity log. */
class Khata
{
    private const NUMBERS = ['id', 'party_id', 'sale_id', 'customer_id', 'amount', 'qty', 'rate', 'total', 'transport', 'discount', 'paid', 'got', 'billed', 'sold', 'prev', 'ordered', 'delivered', 'stock', 'low_level', 'bricks', 'round_id', 'material_id', 'due', 'v', 'i', 'o', 'n', 'plus', 'minus', 'counted', 'computed', 'headcount', 'cost', 'roj', 'mistree', 'spent', 'owner', 'bal', 'fare', 'deduction', 'gross', 'payment', 'due_before', 'entry_id', 'bill_id', 'goods', 'advance', 'waiting', 'season', 'price', 'size', 'folder_id', 'parent_id', 'file_id', 'goods_id', 'issue_id', 'user_id', 'damaged', 'lost', 'issued', 'back', 'good', 'came', 'vehicle_id', 'delivery_id', 'income', 'expense', 'took', 'gave', 'trips', 'usual_fare', 'repaid', 'salary', 'base', 'absent', 'bonus', 'cut', 'taken', 'carry', 'slip', 'gave'];

    /** MySQL sends decimals as text. This turns them into real numbers. */
    public static function rows(string $sql, array $p = []): array
    {
        return array_map(function ($r) {
            $r = (array) $r;
            foreach (self::NUMBERS as $k) {
                if (isset($r[$k])) {
                    $r[$k] = $r[$k] + 0;
                }
            }
            foreach (['active', 'direct', 'sent'] as $k) {
                if (isset($r[$k])) {
                    $r[$k] = (bool) $r[$k];
                }
            }
            return $r;
        }, DB::select($sql, $p));
    }

    public static function one(string $sql, array $p = []): ?array
    {
        return self::rows($sql, $p)[0] ?? null;
    }

    public static function value(string $sql, array $p = []): float
    {
        return (float) (self::one($sql, $p)['v'] ?? 0);
    }

    public static function marks(array $list): string
    {
        return implode(',', array_fill(0, count($list), '?'));
    }

    public const ENTRY = 'select e.id, e.date, e.kind, e.account, e.category, e.party_id, e.particulars, e.amount, e.pay_type, e.qty, e.unit, e.sale_id, e.note, e.source, e.created_at as at,
        c.name as category_name, p.name as party_name, p.type as party_type, s.no as sale_no
        from entries e join categories c on c.id = e.category left join parties p on p.id = e.party_id left join sales s on s.id = e.sale_id';

    /** Payments written on the challan, and parts of the customer's other receipts set against it. */
    public const SALE_PAID = "(coalesce((select sum(case when kind='in' then amount else -amount end) from entries where sale_id = s.id), 0) + coalesce((select sum(amount) from allocations where sale_id = s.id), 0))";

    public const SALE_QTY = 'coalesce((select sum(qty) from sale_items where sale_id = s.id), 0)';

    public const SALE_GONE = 'coalesce((select sum(i.qty) from delivery_items i join deliveries d on d.id = i.delivery_id where d.sale_id = s.id), 0)';

    /** Cash in hand before a date. */
    public static function opening(string $date): float
    {
        return round(self::value("select sum(case when kind='in' then amount else -amount end) as v from entries where account='cash' and date < ?", [$date]), 2);
    }

    public static function closedUpTo(): ?string
    {
        return DB::table('day_closes')->max('date');
    }

    /** Closed days are fixed. The row lock stops a day being closed while an entry is being saved. */
    public static function checkOpen(string ...$dates): void
    {
        DB::table('settings')->where('key', 'cash_lock')->lockForUpdate()->first();
        $d = DB::table('day_closes')->lockForUpdate()->max('date');
        if ($d && $dates && min($dates) <= $d) {
            throw new Problem('The cash book is closed up to :a. The CEO can reopen it.', ['a' => self::day($d)]);
        }
    }

    public static function day(string $d): string
    {
        return date('j M Y', strtotime($d));
    }

    /** 1234567 becomes 12,34,567 */
    public static function num(float $n): string
    {
        $s = rtrim(rtrim(number_format(abs($n), 2, '.', ''), '0'), '.');
        [$i, $f] = array_pad(explode('.', $s), 2, null);
        if (strlen($i) > 3) {
            $i = preg_replace('/\B(?=(\d\d)+$)/', ',', substr($i, 0, -3)).','.substr($i, -3);
        }
        return ($n < 0 ? '−' : '').$i.($f ? ".$f" : '');
    }

    public static function tk(float $n): string
    {
        return ($n < 0 ? '−' : '').'৳'.self::num(abs($n));
    }

    public static function label(string $name, string $type): string
    {
        return $name.' ('.(config('brickfield.party_types')[$type] ?? $type).')';
    }

    /** Finds a person from what was typed, or adds them. */
    public static function party(string $label, ?string $fallback): ?int
    {
        if ($label === '') {
            return null;
        }
        foreach (config('brickfield.party_types') as $type => $title) {
            foreach (array_unique([$title, trans($title, [], 'bn')]) as $word) {
                if (! str_ends_with($label, " ($word)")) {
                    continue;
                }
                $name = mb_substr($label, 0, -mb_strlen(" ($word)"));
                return DB::table('parties')->where(['name' => $name, 'type' => $type])->value('id') ?? self::addParty($name, $type);
            }
        }
        $found = DB::table('parties')->where('name', $label)->get(['id', 'type']);
        $hit = $found->firstWhere('type', $fallback) ?? ($found->count() === 1 ? $found[0] : null);
        return $hit->id ?? self::addParty($label, $fallback ?? 'other');
    }

    private static function addParty(string $name, string $type): int
    {
        return DB::table('parties')->insertGetId(['name' => $name, 'type' => $type, 'created_at' => now(), 'updated_at' => now()]);
    }

    public static function log(string $action, string $entity, string $summary, mixed $before = null): void
    {
        DB::table('activity')->insert([
            'user_id' => auth()->id(), 'action' => $action, 'entity' => $entity, 'summary' => $summary,
            'data' => $before ? json_encode(['before' => $before], JSON_UNESCAPED_UNICODE) : null, 'created_at' => now(),
        ]);
    }

    /** Runs a save so that either all of it is kept or none of it. */
    public static function save(Closure $fn)
    {
        return response()->json(DB::transaction($fn, 3));
    }

    public static function find(string $table, ?int $id, string $missing): object
    {
        return ($id ? DB::table($table)->where('id', $id)->lockForUpdate()->first() : null) ?? throw new Problem($missing);
    }

    public static function stamp(array $row): array
    {
        return $row + ['created_by' => auth()->id(), 'created_at' => now(), 'updated_at' => now()];
    }

    /** Text in the user's language. Dates and digits inside values are turned into Bangla too. */
    public static function say(string $text, array $values = []): string
    {
        if (app()->getLocale() === 'bn') {
            $en = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', ...range('0', '9')];
            $bn = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর', '০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
            // Names keep their own letters; only :date, :a, :b, :n style values are changed
            foreach ($values as $k => $v) {
                $values[$k] = in_array($k, ['name', 'label'], true) ? $v : str_replace($en, $bn, (string) $v);
            }
        }
        return __($text, $values);
    }

    public static function ok(string $text, array $values = [], ?string $go = null): array
    {
        return ['ok' => self::say($text, $values)] + ($go ? ['go' => $go] : []);
    }

    /** The season chosen on screen, or the one that holds today. */
    public static function season(): array
    {
        return once(function () {
            $id = (int) request()->header('X-Season');
            $s = ($id ? DB::table('seasons')->find($id) : null)
                ?? DB::table('seasons')->where('start_date', '<=', today()->toDateString())->where('end_date', '>=', today()->toDateString())->first()
                ?? DB::table('seasons')->orderByDesc('end_date')->first();
            return ['id' => $s->id, 'name' => $s->name, 'from' => $s->start_date, 'to' => $s->end_date];
        });
    }

    /** Start and end of the chosen season, for "between ? and ?". */
    public static function span(): array
    {
        $s = self::season();
        return [$s['from'], $s['to']];
    }

    public static function settings(): array
    {
        $m = DB::table('settings')->pluck('value', 'key');
        return [
            'company' => $m['company'] ?? '', 'address' => $m['address'] ?? '', 'phone' => $m['phone'] ?? '', 'smsTemplate' => $m['sms_template'] ?? '',
            'brickTypes' => array_values(array_filter(array_map('trim', explode("\n", $m['brick_types'] ?? '')), 'strlen')),
        ];
    }

    /** Bricks at the end of the chosen season. Unsold bricks carry over into the next one. */
    public static function stock(): array
    {
        $end = self::season()['to'];
        $prod = self::rows("select stage, coalesce(brick_type,'Not graded') as t, sum(qty) as n from production where date <= ? group by stage, coalesce(brick_type,'Not graded')", [$end]);
        $sold = array_column(self::rows('select i.type as t, sum(i.qty) as n from sale_items i join sales s on s.id = i.sale_id where s.date <= ? group by i.type', [$end]), 'n', 't');
        $gone = array_column(self::rows('select i.type as t, sum(i.qty) as n from delivery_items i join deliveries d on d.id = i.delivery_id where d.date <= ? group by i.type', [$end]), 'n', 't');
        $sum = fn (string $s, ?string $t = null) => array_sum(array_column(array_filter($prod, fn ($r) => $r['stage'] === $s && ($t === null || $r['t'] === $t)), 'n'));
        // Corrections typed in the stock khata. Raw bricks have no type.
        $fix = array_column(self::rows("select coalesce(brick_type, '') as t, sum(qty) as n from stock_changes where date <= ? group by coalesce(brick_type, '')", [$end]), 'n', 't');
        $rawFix = $fix[''] ?? 0;
        unset($fix['']);
        $names = array_unique([...array_map('strval', array_keys($fix)), ...array_column(array_filter($prod, fn ($r) => in_array($r['stage'], ['unloaded', 'ready_damaged'])), 't'), ...array_map('strval', array_keys($sold)), ...array_map('strval', array_keys($gone))]);
        sort($names);
        $types = array_map(function ($t) use ($sum, $sold, $gone, $fix) {
            [$u, $b, $g, $s] = [$sum('unloaded', $t), $sum('ready_damaged', $t), $gone[$t] ?? 0, $sold[$t] ?? 0];
            return ['type' => $t, 'unloaded' => $u, 'broken' => $b, 'delivered' => $g, 'waiting' => $s - $g, 'changed' => $fix[$t] ?? 0, 'ready' => $u - $b - $g + ($fix[$t] ?? 0)];
        }, $names);
        $ready = $sum('unloaded') - $sum('ready_damaged') - array_sum($gone) + array_sum($fix);
        return [
            'made' => $sum('made'), 'raw' => $sum('made') - $sum('raw_damaged') - $sum('loaded') + $rawFix, 'ruined' => $sum('raw_damaged'), 'loaded' => $sum('loaded'), 'unloaded' => $sum('unloaded'), 'rawChanged' => $rawFix, 'kiln' => $sum('loaded') - $sum('unloaded'),
            'ready' => $ready, 'delivered' => array_sum($gone), 'waiting' => array_sum($sold) - array_sum($gone), 'types' => $types,
        ];
    }
}
