<?php

namespace App\Http\Controllers;

use App\Support\Customer;
use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use App\Support\Sms;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;


class SettingsController extends Controller
{
    /** Lists that the entry forms need. */
    public function options()
    {
        $sales = Khata::rows('select s.id, s.no, p.name as customer, s.total - '.Khata::SALE_PAID.' as due from sales s join parties p on p.id = s.customer_id order by s.date desc, s.id desc');
        return [
            'today' => today()->toDateString(),
            'areas' => DB::table('sales')->whereNotNull('area')->distinct()->orderBy('area')->pluck('area'),
            'categories' => DB::table('categories')->where('active', true)->orderBy('kind')->orderBy('sort')->get(['id', 'name', 'kind', 'party_type']),
            'parties' => DB::table('parties')->where('active', true)->orderBy('name')->get(['id', 'name', 'type', 'place', 'phone']),
            'advances' => (object) (auth()->user()->role === 'employee' || ! auth()->user()->opens('sales', 'dues') ? [] : Customer::advances()),
            'openSales' => auth()->user()->role === 'employee' || ! auth()->user()->opens('cash', 'sales') ? [] : array_values(array_filter($sales, fn ($s) => $s['due'] > 0)),
        ];
    }

    public function show()
    {
        $own = DB::table('settings')->where('key', 'like', 'sms_%')->pluck('value', 'key');
        return [
            'categories' => array_map(fn ($c) => ['active' => (bool) $c->active] + (array) $c, DB::table('categories')->orderBy('kind')->orderBy('sort')->get(['id', 'name', 'kind', 'active'])->all()),
            'seasons' => DB::table('seasons')->orderByDesc('start_date')->get(),
            'smsReady' => Sms::ready(),
            'smsTexts' => array_replace(config('brickfield.sms_texts'), array_filter(['receipt' => $own['sms_receipt'] ?? null, 'advance' => $own['sms_advance'] ?? null, 'delivery' => $own['sms_delivery'] ?? null])),
        ];
    }

    public function save(Request $r)
    {
        $in = new Input($r);
        $row = ['company' => $in->need('company', 'the company name'), 'address' => $in->str('address'), 'phone' => $in->str('phone', 60), 'brick_types' => $in->str('brick_types', 1000), 'sms_template' => $in->need('sms_template', 'the reminder message', 500)];
        foreach (array_keys(config('brickfield.sms_texts')) as $k) {
            if ($in->str("sms_$k") !== '') {
                $row["sms_$k"] = $in->str("sms_$k", 500);
            }
        }
        return Khata::save(function () use ($row) {
            foreach ($row as $k => $v) {
                DB::table('settings')->updateOrInsert(['key' => $k], ['value' => $v]);
            }
            Khata::log('changed', 'settings', 'Company details and brick types');
            return Khata::ok('Settings saved.');
        });
    }

    public function saveCategory(Request $r)
    {
        $in = new Input($r);
        $id = $in->opt('id', 40);
        $name = $in->need('name', 'a category name', 80);
        return Khata::save(function () use ($in, $id, $name) {
            if ($id) {
                DB::table('categories')->where('id', $id)->update(['name' => $name, 'active' => $in->str('active') === 'on']);
            } else {
                DB::table('categories')->insert(['id' => 'c'.bin2hex(random_bytes(6)), 'name' => $name, 'kind' => $in->str('kind') === 'in' ? 'in' : 'out']);
            }
            Khata::log($id ? 'changed' : 'added', 'category', $name);
            return Khata::ok('Category saved.');
        });
    }

    public function saveSeason(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $row = ['name' => $in->need('name', 'the season name', 40), 'start_date' => $in->date('start_date'), 'end_date' => $in->date('end_date')];
        return Khata::save(function () use ($id, $row) {
            if ($row['end_date'] <= $row['start_date']) {
                throw new Problem('The season must end after it starts.');
            }
            $clash = DB::table('seasons')->where('start_date', '<=', $row['end_date'])->where('end_date', '>=', $row['start_date'])->when($id, fn ($q) => $q->where('id', '!=', $id))->value('name');
            if ($clash) {
                throw new Problem('These dates overlap with season :name.', ['name' => $clash]);
            }
            $id ? DB::table('seasons')->where('id', $id)->update($row) : DB::table('seasons')->insert($row);
            Khata::log($id ? 'changed' : 'added', 'season', $row['name']);
            return Khata::ok('Season saved.');
        });
    }
}
