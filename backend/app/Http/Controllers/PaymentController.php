<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** The payment khata: what a person's work came to, what was cut, and what was paid. */
class PaymentController extends Controller
{
    /** Payments to people, with the bill written at the same time. A bill without a payment is a line too. */
    public function index(Request $r)
    {
        $in = new Input($r);
        $q = $in->str('q', 80);
        $from = Input::isDate($r->query('from')) ? $r->query('from') : today()->toDateString();
        $to = Input::isDate($r->query('to')) ? $r->query('to') : $from;
        $like = '%'.addcslashes($q, '%_\\').'%';
        $find = $q === '' ? '' : ' and (p.name like ? or x.text like ? or c.name like ?)';
        $more = $q === '' ? [] : [$like, $like, $like];
        $rows = Khata::rows("select x.*, p.name as party, p.type as party_type, c.name as cname from (
                select e.id as entry_id, e.bill_id, e.date, e.party_id, e.category, e.particulars as text, e.pay_type, coalesce(b.qty, e.qty) as qty, coalesce(b.unit, e.unit) as unit, b.rate, b.amount + coalesce(b.deduction,0) as gross, b.deduction, e.amount as payment, b.amount as billed, e.account, e.note
                    from entries e left join bills b on b.id = e.bill_id where e.kind='out' and e.party_id is not null and e.date between ? and ?
                union all select null, b.id, b.date, b.party_id, b.category, b.description, null, b.qty, b.unit, b.rate, b.amount + coalesce(b.deduction,0), b.deduction, 0, b.amount, 'cash', null
                    from bills b where b.date between ? and ? and not exists (select 1 from entries where bill_id = b.id)) x
            join parties p on p.id = x.party_id join categories c on c.id = x.category where 1=1$find order by x.date desc, coalesce(x.entry_id, 0) desc, x.bill_id desc limit 500", [$from, $to, $from, $to, ...$more]);
        $docs = [];
        foreach (DB::table('documents')->get(['id', 'entry_id', 'bill_id', 'name']) as $d) {
            $docs[$d->entry_id ? "e$d->entry_id" : "b$d->bill_id"][] = ['id' => $d->id, 'name' => $d->name];
        }
        $rows = array_map(fn ($x) => $x + ['docs' => array_merge($docs["e{$x['entry_id']}"] ?? [], $docs["b{$x['bill_id']}"] ?? [])], $rows);
        return ['from' => $from, 'to' => $to, 'rows' => $rows, 'total' => array_sum(array_column($rows, 'payment')), 'lock' => Khata::closedUpTo(), 'balances' => (object) $this->balances()];
    }

    /** Above zero: the brick field owes this person. Below zero: they were paid ahead. */
    private function balances(): array
    {
        $rows = Khata::rows("select pid as party_id, sum(v) as v from (
            select party_id as pid, sum(case when kind='in' then amount else -amount end) as v from entries where party_id is not null group by party_id
            union all select party_id, sum(amount) from bills where party_id is not null group by party_id) x group by pid");
        return array_column($rows, 'v', 'party_id');
    }

    public function save(Request $r)
    {
        $in = new Input($r);
        [$entryId, $billId] = [$in->id('entry_id'), $in->id('bill_id')];
        $date = $in->date();
        $qty = $in->num('qty', 'Quantity') ?: null;
        $rate = $in->num('rate', 'Rate') ?: null;
        $gross = round($in->num('gross', 'Total bill') ?? 0, 2);
        $cut = round($in->num('deduction', 'Deduction') ?? 0, 2);
        $pay = round($in->num('payment', 'Payment') ?? 0, 2);
        $type = $in->opt('pay_type');
        if ($type && ! in_array($type, config('brickfield.pay_types'), true)) {
            throw new Problem('Choose a payment type from the list.');
        }
        if ($gross <= 0 && $pay <= 0) {
            throw new Problem('Enter the bill, the payment, or both.');
        }
        if ($cut > 0 && $cut >= $gross) {
            throw new Problem('The deduction must be less than the total bill.');
        }
        $file = $this->read($r);
        $saved = null;
        try {
            return Khata::save(function () use ($in, $entryId, $billId, $date, $qty, $rate, $gross, $cut, $pay, $type, $file, &$saved) {
                $cat = DB::table('categories')->where(['id' => $in->str('category'), 'kind' => 'out'])->first() ?? throw new Problem('Choose a category.');
                $oldEntry = $entryId ? Khata::find('entries', $entryId, 'This entry was already deleted.') : null;
                $oldBill = $billId ? Khata::find('bills', $billId, 'Already deleted.') : null;
                if (($oldEntry && $oldEntry->kind !== 'out') || ($oldEntry && $oldBill && $oldEntry->bill_id !== $oldBill->id)) {
                    throw new Problem('This entry was already deleted.');
                }
                $account = $oldEntry->account ?? 'cash';
                if ($account === 'cash' && ($pay > 0 || $oldEntry)) {
                    Khata::checkOpen(...array_filter([$pay > 0 ? $date : null, $oldEntry?->date]));
                }
                $party = Khata::party($in->need('party', 'who was paid'), $cat->party_type);
                $text = $in->opt('text') ?? $cat->name;
                $unit = $qty ? $in->opt('unit', 20) : null;
                if ($gross > 0) {
                    $row = ['date' => $date, 'party_id' => $party, 'category' => $cat->id, 'description' => $text, 'qty' => $qty, 'unit' => $unit, 'rate' => $rate, 'amount' => $gross - $cut, 'deduction' => $cut ?: null];
                    if ($oldBill) {
                        DB::table('bills')->where('id', $billId)->update($row + ['updated_at' => now()]);
                    } else {
                        $billId = DB::table('bills')->insertGetId(Khata::stamp($row));
                    }
                } else {
                    if ($oldBill) {
                        DB::table('bills')->where('id', $billId)->delete();
                    }
                    $billId = null;
                }
                if ($pay > 0) {
                    // Beside a bill the quantity belongs to the bill, so that materials are not counted twice
                    $row = ['date' => $date, 'kind' => 'out', 'account' => $account, 'category' => $cat->id, 'party_id' => $party, 'particulars' => $text, 'amount' => $pay, 'pay_type' => $billId ? 'bill' : $type, 'qty' => $billId ? null : $qty, 'unit' => $billId ? null : $unit, 'bill_id' => $billId];
                    if ($oldEntry) {
                        DB::table('entries')->where('id', $entryId)->update($row + ['updated_at' => now()]);
                    } else {
                        $entryId = DB::table('entries')->insertGetId(Khata::stamp($row));
                    }
                } elseif ($oldEntry) {
                    DB::table('documents')->where('entry_id', $entryId)->update(['entry_id' => null, 'bill_id' => $billId]);
                    DB::table('entries')->where('id', $entryId)->delete();
                    $entryId = null;
                }
                if ($file) {
                    $saved = bin2hex(random_bytes(16)).'.'.$file['ext'];
                    if (! Storage::disk('local')->put("documents/$saved", $file['data'])) {
                        throw new Problem('The document could not be stored. Try again, or save without it.');
                    }
                    DB::table('documents')->insert(Khata::stamp(['entry_id' => $entryId, 'bill_id' => $entryId ? null : $billId, 'file' => $saved, 'name' => $file['name'], 'mime' => $file['mime'], 'size' => strlen($file['data'])]));
                }
                Khata::log($oldEntry || $oldBill ? 'changed' : 'added', 'payment', Khata::day($date).": $text, ".($gross > 0 ? 'bill '.Khata::tk($gross - $cut).', ' : '').Khata::tk($pay).' paid', $oldEntry || $oldBill ? ['entry' => $oldEntry, 'bill' => $oldBill] : null);
                return Khata::ok(':name saved.', ['name' => $text]);
            });
        } catch (\Throwable $e) {
            if ($saved) { // nothing was recorded, so the file must not stay behind
                Storage::disk('local')->delete("documents/$saved");
            }
            throw $e;
        }
    }

    public function delete(Request $r)
    {
        $in = new Input($r);
        $files = [];
        $answer = Khata::save(function () use ($in, &$files) {
            $e = $in->id('entry_id') ? Khata::find('entries', $in->id('entry_id'), 'This entry was already deleted.') : null;
            $b = $in->id('bill_id') ? Khata::find('bills', $in->id('bill_id'), 'Already deleted.') : null;
            if ((! $e && ! $b) || ($e && $e->kind !== 'out') || ($e && $b && $e->bill_id !== $b->id)) {
                throw new Problem('Already deleted.');
            }
            if ($e?->account === 'cash') {
                Khata::checkOpen($e->date);
            }
            $files = DB::table('documents')->where(fn ($q) => $q->where('entry_id', $e->id ?? 0)->orWhere('bill_id', $b->id ?? 0))->pluck('file')->all();
            DB::table('documents')->whereIn('file', $files)->delete();
            $e && DB::table('entries')->where('id', $e->id)->delete();
            $b && DB::table('bills')->where('id', $b->id)->delete();
            Khata::log('deleted', 'payment', Khata::day(($e ?? $b)->date).': '.($e->particulars ?? $b->description), ['entry' => $e, 'bill' => $b]);
            return Khata::ok('Deleted.');
        });
        self::removeFiles($files);
        return $answer;
    }

    /** Before an entry goes: its documents move to the bill it paid, or are removed with it. */
    public static function releaseDocuments(object $e, array &$files): void
    {
        $docs = DB::table('documents')->where('entry_id', $e->id);
        if ($e->bill_id) {
            $docs->update(['entry_id' => null, 'bill_id' => $e->bill_id]);
            return;
        }
        $files = (clone $docs)->pluck('file')->all();
        $docs->delete();
    }

    public static function removeFiles(array $files): void
    {
        foreach ($files as $f) {
            Storage::disk('local')->delete("documents/$f");
        }
    }

    // ---- photos and PDFs of receipts

    /** The file is checked by its first bytes, not by its name. */
    private function read(Request $r): ?array
    {
        $raw = $r->input('document');
        if (! is_string($raw) || $raw === '') {
            return null;
        }
        $data = strlen($raw) <= 4_400_000 ? base64_decode($raw, true) : false;
        foreach (["\xFF\xD8\xFF" => ['jpg', 'image/jpeg'], "\x89PNG" => ['png', 'image/png'], '%PDF-' => ['pdf', 'application/pdf']] as $start => [$ext, $mime]) {
            if ($data && str_starts_with($data, $start)) {
                $name = trim(preg_replace('/[^\p{L}\p{M}\p{N} ._-]+/u', ' ', (string) (is_string($r->input('document_name')) ? $r->input('document_name') : ''))) ?: "receipt.$ext";
                return ['data' => $data, 'ext' => $ext, 'mime' => $mime, 'name' => mb_substr($name, 0, 150)];
            }
        }
        throw new Problem('Choose a photo or a PDF of up to 2.5 MB.');
    }

    public function document(int $id)
    {
        $d = DB::table('documents')->find($id) ?? abort(404);
        $path = "documents/$d->file";
        if (! Storage::disk('local')->exists($path)) {
            abort(404);
        }
        return ['name' => $d->name, 'mime' => $d->mime, 'data' => base64_encode(Storage::disk('local')->get($path))];
    }

    public function deleteDocument(Request $r)
    {
        $file = null;
        $answer = Khata::save(function () use ($r, &$file) {
            $d = Khata::find('documents', (new Input($r))->id(), 'Already deleted.');
            DB::table('documents')->where('id', $d->id)->delete();
            $file = $d->file;
            Khata::log('deleted', 'document', $d->name);
            return Khata::ok('Deleted.');
        });
        $file && Storage::disk('local')->delete("documents/$file");
        return $answer;
    }
}
