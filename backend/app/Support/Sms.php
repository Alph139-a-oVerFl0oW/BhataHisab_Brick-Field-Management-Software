<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/** SMS through sms.net.bd, and the texts that go out. */
class Sms
{
    public static function ready(): bool
    {
        return (bool) config('brickfield.sms_key');
    }

    /** 01712-345678 or ০১৭১২৩৪৫৬৭৮ becomes 8801712345678. Anything else is not a mobile number. */
    public static function mobile(?string $p): ?string
    {
        $d = preg_replace('/\D/', '', strtr((string) $p, ['০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4', '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9']));
        return preg_match('/^(?:88)?(01[3-9]\d{8})$/', $d, $m) ? '88'.$m[1] : null;
    }

    /** Fills a message. $kind is a key of config('brickfield.sms_texts'). */
    public static function text(string $kind, array $values): string
    {
        $all = ['company' => Khata::settings()['company']] + $values;
        $own = DB::table('settings')->where('key', "sms_$kind")->value('value');
        return strtr($own ?: config("brickfield.sms_texts.$kind"), array_combine(array_map(fn ($k) => '{'.$k.'}', array_keys($all)), array_map('strval', $all)));
    }

    public static function send(int $party, ?string $phone, string $message): bool
    {
        if (! self::ready() || ! $to = self::mobile($phone)) {
            return false;
        }
        try {
            $ok = Http::asForm()->timeout(12)->post(config('brickfield.sms_url'), ['api_key' => config('brickfield.sms_key'), 'msg' => $message, 'to' => $to])->json('error') === 0;
        } catch (\Throwable) {
            $ok = false;
        }
        DB::table('sms_log')->insert(['party_id' => $party, 'phone' => $to, 'message' => $message, 'sent' => $ok, 'user_id' => auth()->id(), 'created_at' => now()]);
        return $ok;
    }

    /** Adds the result of an SMS to a saved answer. The record stays saved when the SMS fails. */
    public static function after(array $answer, int $party, string $message): array
    {
        $sent = self::send($party, DB::table('parties')->where('id', $party)->value('phone'), $message);
        $answer['ok'] .= ' '.__($sent ? 'SMS sent.' : 'The SMS could not be sent. Check the phone number and the SMS balance.');
        return $answer;
    }
}
