<?php

namespace App\Support;

use Illuminate\Http\Request;

/** Reads and checks form values, with messages a person can act on. */
class Input
{
    public function __construct(private Request $r)
    {
    }

    public function str(string $k, int $max = 300): string
    {
        $v = $this->r->input($k);
        return is_scalar($v) ? mb_substr(trim((string) $v), 0, $max) : '';
    }

    public function opt(string $k, int $max = 300): ?string
    {
        $v = $this->str($k, $max);
        return $v === '' ? null : $v;
    }

    public function need(string $k, string $label, int $max = 120): string
    {
        return $this->opt($k, $max) ?? throw new Problem('Enter :label.', ['label' => __($label)]);
    }

    public static function number(string $s, string $label): ?float
    {
        $s = str_replace([',', '০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'], ['', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], trim($s));
        if ($s === '') {
            return null;
        }
        if (! preg_match('/^\d+(\.\d+)?$/', $s)) {
            throw new Problem(':label must be a number.', ['label' => __($label)]);
        }
        if ((float) $s >= 1e11) {
            throw new Problem(':label is too large.', ['label' => __($label)]);
        }
        return (float) $s;
    }

    public function num(string $k, string $label): ?float
    {
        return self::number($this->str($k), $label);
    }

    public function amount(string $k = 'amount', string $label = 'Amount'): float
    {
        $n = round($this->num($k, $label) ?? 0, 2);
        return $n > 0 ? $n : throw new Problem(':label must be more than 0.', ['label' => __($label)]);
    }

    public static function isDate(?string $d): bool
    {
        return $d !== null && preg_match('/^(\d{4})-(\d\d)-(\d\d)$/', $d, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]);
    }

    public function date(string $k = 'date'): string
    {
        $d = $this->str($k);
        return self::isDate($d) ? $d : throw new Problem('Enter a valid date.');
    }

    public function id(string $k = 'id'): ?int
    {
        $v = $this->str($k);
        return ctype_digit($v) && strlen($v) < 12 && (int) $v > 0 ? (int) $v : null;
    }

    public function list(string $k): array
    {
        $v = $this->r->input($k);
        return is_array($v) ? array_values($v) : [];
    }
}
