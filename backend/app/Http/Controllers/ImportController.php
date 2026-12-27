<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Saves a khata workbook. The website reads the Excel file and sends its rows here. */
class ImportController extends Controller
{
    public function status()
    {
        return ['count' => DB::table('entries')->where('source', 'like', 'excel%')->count()];
    }

    public function run(Request $r)
    {
        foreach (['entries', 'bills', 'production', 'headcounts', 'sales'] as $k) {
            if (! is_array($r->input($k))) {
                throw new Problem('The Excel data did not arrive completely. Try again.');
            }
        }
        $data = $r->only('entries', 'bills', 'production', 'headcounts', 'sales');
        foreach ($data['entries'] as $e) {
            if (! Input::isDate($e['date'] ?? null) || ! is_numeric($e['amount'] ?? null) || $e['amount'] <= 0 || ! in_array($e['kind'] ?? '', ['in', 'out'], true)) {
                throw new Problem('An entry in the Excel data is not valid. Nothing was imported.');
            }
        }
        return Khata::save(function () use ($data) {
            $cash = array_column(array_filter($data['entries'], fn ($e) => $e['account'] === 'cash'), 'date');
            Khata::checkOpen(...$cash);
            if (DB::table('entries')->where('source', 'like', 'excel%')->exists()) {
                throw new Problem('An Excel import is already in the app. Undo it first if you want to import again.');
            }
            $ids = [];
            $party = function (?array $p) use (&$ids) {
                if (! $p) {
                    return null;
                }
                $k = mb_strtolower($p['name'])."|{$p['type']}";
                if (! isset($ids[$k])) {
                    $ids[$k] = DB::table('parties')->where(['name' => $p['name'], 'type' => $p['type']])->value('id')
                        ?? DB::table('parties')->insertGetId(['name' => $p['name'], 'type' => $p['type'], 'source' => 'excel', 'created_at' => now(), 'updated_at' => now()]);
                }
                if (! empty($p['place'])) {
                    DB::table('parties')->where('id', $ids[$k])->whereNull('place')->update(['place' => $p['place']]);
                }
                return $ids[$k];
            };
            $sales = [];
            foreach ($data['sales'] as $s) {
                $sales[$s['no']] = DB::table('sales')->insertGetId(Khata::stamp(['no' => $s['no'], 'date' => $s['date'], 'customer_id' => $party(['name' => $s['customer'], 'type' => 'customer']), 'total' => $s['total'], 'source' => 'excel',
                    'note' => 'From the old khata. The total is the money received; the brick quantity was not recorded.']));
            }
            $pick = fn (array $row, array $keys) => array_combine($keys, array_map(fn ($k) => $row[$k] ?? null, $keys));
            $insert = fn (string $table, array $rows) => array_map(fn ($chunk) => DB::table($table)->insert($chunk), array_chunk($rows, 200));
            $insert('entries', array_map(fn ($e) => Khata::stamp($pick($e, ['date', 'kind', 'account', 'category', 'particulars', 'amount', 'qty', 'unit', 'note', 'source'])
                + ['party_id' => $party($e['party'] ?? null), 'pay_type' => $e['payType'] ?? null, 'sale_id' => isset($e['saleNo']) ? $sales[$e['saleNo']] : null]), $data['entries']));
            $insert('bills', array_map(fn ($b) => Khata::stamp($pick($b, ['date', 'category', 'description', 'qty', 'unit', 'rate', 'amount', 'transport', 'market', 'source']) + ['party_id' => $party($b['party'] ?? null)]), $data['bills']));
            $insert('production', array_map(fn ($p) => Khata::stamp($pick($p, ['date', 'stage', 'qty', 'note', 'source'])), $data['production']));
            $insert('headcounts', array_map(fn ($h) => $pick($h, ['date', 'team', 'headcount', 'source']), $data['headcounts']));
            $n = count($data['entries']);
            $last = max($cash);
            Khata::log('imported', 'Excel file', Khata::num($n)." entries up to $last");
            return Khata::ok(':n entries imported.', ['n' => Khata::num($n)], "/cashbook?date=$last");
        });
    }

    public function undo()
    {
        return Khata::save(function () {
            $first = DB::table('entries')->where('source', 'like', 'excel%')->where('account', 'cash')->min('date');
            Khata::checkOpen(...array_filter([$first]));
            foreach (['entries', 'bills', 'production', 'headcounts'] as $t) {
                DB::table($t)->where('source', 'like', 'excel%')->delete();
            }
            DB::statement("delete from sales where source='excel' and id not in (select sale_id from entries where sale_id is not null) and id not in (select sale_id from allocations)");
            if (DB::table('sales')->where('source', 'excel')->exists()) {
                throw new Problem('New payments were added to sales from Excel. Delete those payments first.');
            }
            DB::statement("delete from parties where source='excel' and id not in (select party_id from entries where party_id is not null) and id not in (select party_id from bills where party_id is not null)
                and id not in (select customer_id from sales) and id not in (select party_id from production where party_id is not null)");
            Khata::log('undid', 'Excel file', 'All imported records removed');
            return Khata::ok('Import removed.');
        });
    }
}
