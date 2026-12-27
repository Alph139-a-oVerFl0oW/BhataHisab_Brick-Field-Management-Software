<?php

/*
 * Checks the main rules of the book against a real database. Run by GitHub before every deploy:
 *   php tests/smoke.php
 * It empties the database it is pointed at, so it only runs on a database whose name ends in "_test".
 */

use Illuminate\Contracts\Console\Kernel as Console;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Once;

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Console::class)->bootstrap();
if (! str_ends_with((string) DB::getDatabaseName(), '_test')) {
    exit("Stopped: the database name must end in _test.\n");
}
config(['brickfield.setup_code' => 'smoke-test-code', 'cache.default' => 'array']);
Artisan::call('db:wipe', ['--force' => true]);

$token = null;
$failed = 0;
$api = function (string $method, string $path, array $data = [], array $head = []) use ($app, &$token) {
    $app['auth']->forgetGuards();
    Once::flush();
    $r = Request::create("/api/$path", $method, $data, [], [], ['HTTP_ACCEPT' => 'application/json'] + ($token ? ['HTTP_AUTHORIZATION' => "Bearer $token"] : []) + $head);
    $res = $app->make(Kernel::class)->handle($r);
    return [$res->getStatusCode(), json_decode($res->getContent(), true)];
};
$check = function (string $name, $got, $want) use (&$failed) {
    $good = $got == $want;
    $failed += $good ? 0 : 1;
    echo $good ? "ok    $name\n" : "FAIL  $name: got ".json_encode($got).', wanted '.json_encode($want)."\n";
};
$user = fn (string $u) => $api('POST', 'login', ['username' => $u, 'password' => 'password-1'])[1]['token'] ?? null;

$check('nothing is open without signing in', $api('GET', 'cashbook')[0], 401);
$check('wrong setup code is refused', $api('POST', 'setup', ['code' => 'no', 'name' => 'A', 'username' => 'boss', 'password' => 'password-1'])[0], 422);
[, $r] = $api('POST', 'setup', ['code' => 'smoke-test-code', 'name' => 'Boss', 'username' => 'boss', 'password' => 'password-1']);
$token = $r['token'] ?? null;
$check('setup works only once', $api('POST', 'setup', ['code' => 'smoke-test-code', 'name' => 'B', 'username' => 'other', 'password' => 'password-1'])[0], 422);

$api('POST', 'entries', ['date' => '2026-12-01', 'kind' => 'in', 'category' => 'owner', 'amount' => '১০,০০০', 'particulars' => 'Owner']);
$api('POST', 'entries', ['date' => '2026-12-02', 'kind' => 'out', 'category' => 'fuel', 'amount' => '4000', 'particulars' => 'ডিজেল ৩০ লিটার', 'qty' => '30', 'unit' => 'ltr']);
[, $d] = $api('GET', 'cashbook', ['date' => '2026-12-03']);
$check('cash carries forward', $d['opening'], 6000);
$check('messages come in Bangla', str_contains($api('POST', 'entries', ['date' => '2026-12-02', 'kind' => 'out', 'category' => 'fuel', 'amount' => 'x'], ['HTTP_ACCEPT_LANGUAGE' => 'bn'])[1]['error'], 'সংখ্যায়'), true);

[, $s] = $api('POST', 'sales', ['date' => '2026-12-03', 'no' => '1', 'party' => 'Rana', 'phone' => '01712345678', 'area' => 'Cumilla', 'item_type' => ['No. 1'], 'item_qty' => ['5000'], 'item_rate' => ['11000'], 'paid' => '20000']);
$id = (int) basename($s['go']);
$check('due is total minus paid', $api('GET', 'dues')[1]['rows'][0]['due'], 35000);
$check('too many bricks cannot be delivered', $api('POST', 'deliveries', ['sale_id' => $id, 'date' => '2026-12-03', 'item_type' => ['No. 1'], 'item_qty' => ['6000']])[0], 422);
$check('part delivery', $api('POST', 'deliveries', ['sale_id' => $id, 'date' => '2026-12-03', 'item_type' => ['No. 1'], 'item_qty' => ['3000']])[0], 200);
$check('bricks waiting', $api('GET', 'production')[1]['stock']['waiting'], 2000);

$api('POST', 'bills', ['date' => '2026-12-03', 'category' => 'majee', 'party' => 'Horun', 'qty' => '100000', 'rate' => '1600', 'amount' => '160000']);
$api('POST', 'entries', ['date' => '2026-12-03', 'kind' => 'out', 'account' => 'direct', 'category' => 'majee', 'party' => 'Horun', 'amount' => '500000', 'pay_type' => 'advance']);
[, $p] = $api('GET', 'profit');
$check('cost is the work done, not the advance', array_sum(array_column($p['cost'], 'v')), 164000);
$check('the rest of the advance is shown', $p['ahead'], 340000);
$check('a sale counts when the challan is written', $p['income'][0]['v'], 55000);

[, $m] = $api('GET', 'materials');
$check('diesel from the cash book is in stock', array_column($m['materials'], 'stock', 'name')['Diesel'], 30);

$check('a wrong count needs a note', $api('POST', 'days/close', ['date' => '2026-12-03', 'counted' => '1'])[0], 422);
$check('day closes', $api('POST', 'days/close', ['date' => '2026-12-03', 'counted' => '26000'])[0], 200);
$check('closed days are fixed', $api('POST', 'entries', ['date' => '2026-12-01', 'kind' => 'in', 'category' => 'owner', 'amount' => '5'])[0], 422);

$api('POST', 'seasons', ['name' => '2027-28', 'start_date' => '2027-09-01', 'end_date' => '2028-08-31']);
$next = ['HTTP_X_SEASON' => (string) DB::table('seasons')->where('name', '2027-28')->value('id')];
$check('a new season starts without costs', $api('GET', 'profit', [], $next)[1]['cost'], []);
$check('balances carry into the new season', array_column($api('GET', 'parties', [], $next)[1]['rows'], 'prev', 'name')['Horun'], -340000);

foreach (['manager', 'accountant', 'employee'] as $role) {
    $api('POST', 'users', ['name' => $role, 'username' => $role, 'password' => 'password-1', 'role' => $role]);
}
$boss = $token;
$token = $user('manager');
$check('manager keeps the cash book', $api('GET', 'cashbook')[0], 200);
$check('manager does not see profit', $api('GET', 'profit')[0], 403);
$check('manager cannot reopen a day', $api('POST', 'days/reopen', ['date' => '2026-12-03'])[0], 403);
$token = $user('accountant');
$check('accountant sees profit', $api('GET', 'profit')[0], 200);
$check('accountant cannot add users', $api('POST', 'users', ['name' => 'x', 'username' => 'xyz', 'password' => 'password-1', 'role' => 'ceo'])[0], 403);
$token = $user('employee');
$check('employee records production', $api('POST', 'production', ['date' => '2026-12-04', 'stage' => 'made', 'qty' => '1000'])[0], 200);
foreach (['cashbook', 'sales', 'parties', 'dues', 'reports', 'export', 'profit', 'settings'] as $path) {
    $check("employee cannot open $path", $api('GET', $path)[0], 403);
}
$check('employee overview holds no money', array_keys($api('GET', 'overview')[1]), ['today', 'stock']);
$token = $boss;
$check('users can be switched off', $api('POST', 'users', ['id' => DB::table('users')->where('username', 'employee')->value('id'), 'name' => 'e', 'role' => 'employee', 'active' => 'no'])[0], 200);
$check('a switched off user cannot sign in', $user('employee'), null);
$mid = DB::table('users')->where('username', 'manager')->value('id');
$check('details are saved', $api('POST', 'users', ['id' => $mid, 'name' => 'Karim', 'role' => 'manager', 'designation' => 'Field manager', 'shift_id' => '1', 'item_weekend' => ['5', '6']])[0], 200);
$check('details are shown', array_values(array_filter($api('GET', 'users')[1]['users'], fn ($u) => $u['id'] === $mid))[0]['weekends'], '5,6');
$check('a shift in use stays', $api('POST', 'shifts/delete', ['id' => '1'])[0], 422);
$check('new sign-in details', $api('POST', 'users/credentials', ['id' => $mid, 'username' => 'karim@field.com', 'password' => 'password-1'])[0], 200);
$check('old username stops working', $user('manager'), null);
$token = $user('karim@field.com');
$check('only the CEO sees users', $api('GET', 'users')[0], 403);
$check('own password needs the current one', $api('POST', 'me/password', ['current' => 'no', 'password' => 'password-2'])[0], 422);
$token = $boss;
// Access per person
$set = fn (string $role, array $pages) => $api('POST', 'users', ['id' => $mid, 'name' => 'Karim', 'role' => $role, 'item_access' => $pages]);
$who = $user('karim@field.com');
$as = function (string $t, string $m, string $p, array $b = []) use ($api, &$token, $boss) {
    $token = $t;
    $x = $api($m, $p, $b);
    $token = $boss;
    return $x;
};
$check('the CEO chooses pages', $set('manager', ['sales', 'profit'])[0], 200);
$check('a page that was given opens', $as($who, 'GET', 'profit')[0], 200);
$check('a page that was taken away stays shut', $as($who, 'GET', 'cashbook')[0], 403);
$check('and cannot be written to', $as($who, 'POST', 'production', ['date' => '2026-12-04', 'stage' => 'made', 'qty' => '5'])[0], 403);
$check('the overview hides money without the cash book', array_keys($as($who, 'GET', 'overview')[1]), ['today', 'stock']);
$check('the app is told which pages', $as($who, 'GET', 'me')[1]['user']['access'], ['sales', 'profit']);
$set('employee', ['deliveries', 'purchases']);
$check('an employee can look at a page they were given', $as($who, 'GET', 'purchases')[0], 200);
$check('but not write money there', $as($who, 'POST', 'bills', ['date' => '2026-12-05', 'category' => 'coal', 'party' => 'X', 'amount' => '5'])[0], 403);
$set('manager', config('brickfield.access_of')['manager']);
$check('the usual pages follow the role', DB::table('users')->where('id', $mid)->value('access'), null);
$check('other people cannot rename themselves', [$as($who, 'POST', 'me', ['name' => 'Boss', 'username' => 'zzz', 'phone' => '017'])[0], DB::table('users')->where('id', $mid)->value('name'), DB::table('users')->where('id', $mid)->value('phone')], [200, 'Karim', '017']);
$check('a new sign-in email needs the password', $api('POST', 'me', ['name' => 'Boss', 'username' => 'boss@field.com'])[0], 422);
$check('the CEO changes name and email', $api('POST', 'me', ['name' => 'New Name', 'username' => 'boss@field.com', 'current' => 'password-1'])[0], 200);
$check('and signs in with it', is_string($user('boss@field.com')), true);
$api('POST', 'me', ['name' => 'Boss', 'username' => 'boss', 'current' => 'password-1']);
$check('user is removed', $api('POST', 'users/delete', ['id' => $mid])[0], 200);
$check('a removed user cannot sign in', $user('karim@field.com'), null);
$check('the username is free again', $api('POST', 'users', ['name' => 'New', 'username' => 'karim@field.com', 'password' => 'password-1', 'role' => 'employee'])[0], 200);
$check('nobody can create a second CEO', $api('POST', 'users', ['name' => 'Two', 'username' => 'second', 'password' => 'password-1', 'role' => 'ceo'])[0], 422);
$check('nobody can be made CEO', $api('POST', 'users', ['id' => DB::table('users')->where('username', 'karim@field.com')->value('id'), 'name' => 'New', 'role' => 'ceo'])[0], 422);
$check('the CEO cannot remove themselves', $api('POST', 'users/delete', ['id' => DB::table('users')->where('username', 'boss')->value('id')])[0], 422);

// ---- challans, deliveries, dues, advances, payments and loads (December 2026)
$token = $boss;
$date = '2026-12-20';
[, $x] = $api('POST', 'sales', ['date' => $date, 'no' => 'A1', 'party' => 'Selim', 'phone' => '01812345678', 'item_type' => ['No. 1', 'No. 2'], 'item_qty' => ['2000', '1000'], 'item_rate' => ['10000', '8000'], 'transport' => '1000', 'discount' => '500', 'paid' => '8500', 'deliver_on' => '2026-12-22', 'pay_on' => '2026-12-25']);
$a1 = (int) basename($x['go']);
$selim = DB::table('parties')->where('name', 'Selim')->value('id');
$due = fn () => array_column($api('GET', 'dues')[1]['rows'], 'due', 'name')['Selim'] ?? 0;
$inHand = fn () => $api('GET', 'cashbook', ['date' => '2027-01-31'])[1]['opening'];
[, $c] = $api('GET', 'challans', ['list' => 'today', 'from' => $date]);
$check('the challans of one day', [array_column($c['rows'], 'no'), $c['sum']['total'], $c['sum']['due'], array_column($c['types'], 'amount', 'type')], [['A1'], 28500, 20000, ['No. 1' => 20000, 'No. 2' => 8000]]);
$check('challans waiting for bricks', array_column($api('GET', 'challans', ['list' => 'waiting'])[1]['rows'], 'no'), ['A1', '1']);
$check('challans are found by phone', $api('GET', 'challans', ['q' => '০১৮১২'])[1]['sum']['n'], 1);
$check('a search finds nothing it should not', $api('GET', 'challans', ['q' => '%'])[1]['sum']['n'], 0);

$before = $inHand();
[, $x] = $api('POST', 'deliveries', ['sale_id' => $a1, 'date' => $date, 'item_type' => ['No. 1', 'No. 2'], 'item_qty' => ['500', '1000'], 'vehicle' => 'T-1', 'driver' => 'Jamal', 'driver_phone' => '019', 'fare' => '700', 'fare_paid' => 'on', 'deliver_on' => '2026-12-23', 'then' => 'print']);
$del = (int) basename(parse_url($x['go'], PHP_URL_PATH));
$check('a delivery can go straight to printing', $x['go'], "/deliveries/$del?print=1");
$check('the fare leaves the cash book', $inHand(), $before - 700);
[, $w] = $api('GET', 'deliveries/pending', ['by' => '2026-12-23']);
$check('deliveries planned up to a day', [array_column($w['rows'], 'no'), array_column($w['rows'][0]['types'], 'left', 'type')], [['A1'], ['No. 1' => 1500, 'No. 2' => 0]]);
[, $w] = $api('GET', 'deliveries/done', ['from' => $date]);
$check('deliveries of a day', [$w['rows'][0]['bought'], $w['rows'][0]['left'], $w['rows'][0]['fare']], [3000, 1500, 700]);
$check('the slip shows what is left', $api('GET', "deliveries/$del")[1]['delivery']['left'], ['No. 1' => 1500]);
$api('POST', 'deliveries/delete', ['id' => $del]);
$check('removing it gives the fare back', $inHand(), $before);

$api('POST', 'sales', ['date' => '2026-12-21', 'no' => 'A2', 'party' => 'Selim', 'item_type' => ['No. 1'], 'item_qty' => ['1000'], 'item_rate' => ['10000']]);
$check('two challans are owed', $due(), 30000);
[, $x] = $api('POST', 'receipts/due', ['party_id' => $selim, 'date' => '2026-12-21', 'amount' => '25000', 'pay_on' => '2026-12-30', 'then' => 'print']);
$rec = (int) basename(parse_url($x['go'], PHP_URL_PATH));
$check('a due is collected', [$due(), DB::table('entries')->where('party_id', $selim)->where('receipt', 'due')->count(), $inHand()], [5000, 1, $before + 25000]);
[, $x] = $api('GET', "receipts/$rec");
$check('the oldest challan is paid first', [array_column($x['receipt']['challans'], 'amount', 'no'), $x['receipt']['due_before'], $x['due']], [['A1' => 20000, 'A2' => 5000], 30000, 5000]);
$check('the challan shows the payment', $api('GET', "sales/$a1")[1]['payments'][1]['amount'], 20000);
$check('the promise is kept', DB::table('parties')->where('id', $selim)->value('pay_on'), '2026-12-30');
$check('collections of the day', array_column($api('GET', 'receipts', ['kind' => 'due', 'from' => '2026-12-21', 'to' => '2026-12-21'])[1]['rows'], 'amount'), [25000]);
$api('POST', 'entries', ['id' => $rec, 'date' => '2026-12-21', 'kind' => 'in', 'category' => 'sale', 'party' => 'Selim (Customer)', 'particulars' => 'Due', 'amount' => '21000']);
$check('a corrected receipt corrects the due', $due(), 9000);
$api('POST', 'receipts/due', ['party_id' => $selim, 'date' => '2026-12-22', 'amount' => '10000']);
$check('more than the due becomes an advance', [$due(), DB::table('parties')->where('id', $selim)->value('pay_on'), ((array) $api('GET', 'options')[1]['advances'])[$selim]], [0, null, 1000]);
$check('nothing more can be collected', $api('POST', 'receipts/due', ['party_id' => $selim, 'date' => '2026-12-22', 'amount' => '5'])[0], 422);
$api('POST', 'receipts/advance', ['party' => 'Selim', 'date' => '2026-12-22', 'amount' => '4000', 'note' => 'x']);
$check('an advance is on its own list', array_column($api('GET', 'receipts', ['kind' => 'advance', 'from' => '2026-12-22'])[1]['rows'], 'v'), [4000]);
$cash = $inHand();
$api('POST', 'sales', ['date' => '2026-12-22', 'no' => 'A3', 'party' => 'Selim', 'item_type' => ['No. 1'], 'item_qty' => ['1000'], 'item_rate' => ['10000'], 'paid' => '2000', 'use_advance' => 'on']);
$check('the advance pays a new challan without moving cash', [$due(), $inHand()], [3000, $cash + 2000]);
$check('the advance is used up', (array) $api('GET', 'options')[1]['advances'], []);
$bal = fn () => array_values(array_filter($api('GET', 'parties')[1]['rows'], fn ($p) => $p['name'] === 'Selim'))[0];
$check('the ledger agrees with the due', $bal()['sold'] - $bal()['got'], 3000);
$check('the areas page agrees too', array_sum(array_column($api('GET', 'areas')[1]['rows'], 'total')) - array_sum(array_column($api('GET', 'areas')[1]['rows'], 'paid')), 38000);
$check('the day is summed up', array_column($api('GET', 'cashbook', ['date' => '2026-12-22'])[1]['summary'], 'v', 't'), ['due' => 10000, 'advance' => 4000, 'sale' => 2000]);

$cash = $inHand();
$png = base64_encode("\x89PNG\r\n\x1a\nxxxx");
$check('a payment with a bill', $api('POST', 'payments', ['date' => $date, 'category' => 'load', 'party' => 'Babul', 'text' => 'Loading', 'qty' => '10000', 'unit' => 'pcs', 'rate' => '500', 'gross' => '5000', 'deduction' => '200', 'payment' => '3000', 'document' => $png, 'document_name' => 'a/b.png'])[0], 200);
[, $x] = $api('GET', 'payments', ['from' => $date]);
$row = $x['rows'][0];
$babul = DB::table('parties')->where('name', 'Babul')->value('id');
$check('the payment khata', [$row['gross'], $row['deduction'], $row['payment'], $x['total'], $x['balances'][$babul], $inHand()], [5000, 200, 3000, 3000, 1800, $cash - 3000]);
$check('the document opens', [$api('GET', 'documents/'.$row['docs'][0]['id'])[1]['data'], $row['docs'][0]['name']], [$png, 'a b.png']);
$check('a web page is not a document', $api('POST', 'payments', ['date' => $date, 'category' => 'load', 'party' => 'Babul', 'payment' => '1', 'document' => base64_encode('<script>')])[0], 422);
$file = storage_path('app/private/documents/'.DB::table('documents')->value('file'));
$api('POST', 'payments', ['entry_id' => $row['entry_id'], 'bill_id' => $row['bill_id'], 'date' => $date, 'category' => 'load', 'party' => 'Babul', 'text' => 'Loading', 'gross' => '5000', 'payment' => '5000']);
$check('a payment is corrected in place', [DB::table('bills')->where('party_id', $babul)->count(), $api('GET', 'payments', ['from' => $date])[1]['balances'][$babul], is_file($file)], [1, 0, true]);
$api('POST', 'payments/delete', ['entry_id' => $row['entry_id'], 'bill_id' => $row['bill_id']]);
$check('and removed with its document', [$inHand(), DB::table('documents')->count(), is_file($file)], [$cash, 0, false]);

$api('POST', 'production', ['date' => $date, 'stage' => 'loaded', 'qty' => '700', 'new_round' => 'Round 7', 'party' => 'Babul']);
[, $x] = $api('GET', 'loads', ['from' => $date, 'to' => $date]);
$check('a load starts its round', [$x['totals'][0]['round'], $x['totals'][0]['qty']], ['Round 7', 700]);
$api('POST', 'production', ['id' => $x['rows'][0]['id'], 'date' => $date, 'stage' => 'loaded', 'qty' => '800', 'round_id' => $x['rows'][0]['round_id']]);
$check('a load is corrected', $api('GET', 'loads', ['round' => $x['rows'][0]['round_id']])[1]['totals'][0]['qty'], 800);

$api('POST', 'users', ['name' => 'Field', 'username' => 'field1', 'password' => 'password-1', 'role' => 'employee', 'item_access' => ['deliveries', 'production', 'sales', 'cash', 'dues']]);
$token = $user('field1');
[, $w] = $api('GET', 'deliveries/pending');
$check('employees see no money on deliveries', array_filter(array_column($w['rows'], 'due')), []);
$api('POST', 'deliveries', ['sale_id' => $a1, 'date' => $date, 'item_type' => ['No. 1'], 'item_qty' => ['100'], 'fare' => '900', 'fare_paid' => 'on']);
$check('and cannot take a fare from cash', [DB::table('deliveries')->where('sale_id', $a1)->value('fare'), DB::table('entries')->where('amount', 900)->count()], [null, 0]);
foreach (['payments', 'receipts/due', 'receipts/advance', 'receipts/settle', 'dues/promise', 'payments/delete', 'documents/delete', 'deliveries/plan'] as $path) {
    $check("employees cannot write to $path", $api('POST', $path, ['id' => '1'])[0], 403);
}
$check('employees cannot change a load', $api('POST', 'production', ['id' => '1', 'date' => $date, 'stage' => 'loaded', 'qty' => '1'])[0], 422);
$token = $boss;

// ---- unload khata and stock khata
$token = $boss;
$before = $api('GET', 'stock')[1]['stock'];
$api('POST', 'unloads', ['date' => $date, 'new_round' => 'Round 7', 'item_type' => ['No. 1', 'No. 2', 'Picket'], 'item_qty' => ['১৮৫০০', '10000', '']]);
[, $x] = $api('GET', 'loads', ['stage' => 'unloaded', 'from' => $date, 'to' => $date]);
$ids = array_column($x['rows'], 'id');
$check('one unload holds several brick types', [array_column($x['rows'], 'qty', 'brick_type'), $x['totals'][0]['round']], [['No. 1' => 18500, 'No. 2' => 10000], 'Round 7']);
$check('an unload needs bricks', $api('POST', 'unloads', ['date' => $date, 'item_type' => ['No. 1'], 'item_qty' => ['']])[0], 422);
$api('POST', 'unloads', ['item_id' => $ids, 'date' => $date, 'item_type' => ['No. 1'], 'item_qty' => ['20000']]);
$check('correcting it replaces it', $api('GET', 'stock')[1]['stock']['ready'], $before['ready'] + 20000);
$check('an old copy is not saved over a new one', $api('POST', 'unloads', ['item_id' => $ids, 'date' => $date, 'item_type' => ['No. 1'], 'item_qty' => ['5']])[0], 422);
$check('stock is corrected with a reason', [$api('POST', 'stock', ['date' => $date, 'reason' => 'Counted', 'brick_type' => 'No. 1', 'minus' => '500'])[0], $api('POST', 'stock', ['date' => $date, 'reason' => 'Bought', 'brick_type' => 'raw', 'plus' => '700'])[0]], [200, 200]);
[, $x] = $api('GET', 'stock');
$check('the correction counts', [$x['stock']['ready'], $x['stock']['raw'], count($x['rows']), $x['rows'][0]['by']], [$before['ready'] + 19500, $before['raw'] + 700, 2, 'Boss']);
$check('a reason and one box are needed', [$api('POST', 'stock', ['date' => $date, 'brick_type' => 'No. 1', 'plus' => '5'])[0], $api('POST', 'stock', ['date' => $date, 'reason' => 'x', 'brick_type' => 'No. 1', 'plus' => '5', 'minus' => '5'])[0]], [422, 422]);
$api('POST', 'stock/delete', ['id' => $x['rows'][0]['id']]);
$check('a correction can be removed', $api('GET', 'stock')[1]['stock']['raw'], $before['raw']);
$new = $api('GET', 'loads', ['stage' => 'unloaded', 'from' => $date, 'to' => $date])[1]['rows'][0]['id'];
$token = $user('field1');
$check('employees record an unload, without prices', [$api('POST', 'unloads', ['date' => $date, 'item_type' => ['No. 1'], 'item_qty' => ['10']])[0], $api('GET', 'stock')[1]['rates']], [200, null]);
$check('but do not correct anything', [$api('POST', 'stock', [])[0], $api('POST', 'unloads/delete', ['item_id' => [$new]])[0], $api('POST', 'unloads', ['item_id' => [$new], 'date' => $date, 'item_type' => ['No. 1'], 'item_qty' => ['1']])[0]], [403, 403, 422]);
$token = $boss;

// ---- customers with a previous due, and the ledger by season
$token = $boss;
[$p0, $a0] = [$api('GET', 'profit')[1]['income'], $api('GET', 'areas')[1]['rows']];
$check('a customer with a previous due', $api('POST', 'customers', ['name' => 'Khaled', 'place' => 'Kulaura', 'phone' => '01313849118', 'previous' => '৫০,০০০', 'note' => 'Ref'])[0], 200);
$one = fn () => array_values(array_filter($api('GET', 'customers')[1]['rows'], fn ($c) => $c['name'] === 'Khaled'))[0];
$k = $one();
$check('the previous due is owed', [$k['total'], $k['paid'], $k['prev'], array_column($api('GET', 'dues')[1]['rows'], 'due', 'name')['Khaled']], [50000, 0, 50000, 50000]);
$check('but is no sale of this season', [$api('GET', 'profit')[1]['income'], $api('GET', 'areas')[1]['rows'], $api('GET', 'challans', ['q' => 'Khaled'])[1]['sum']['n']], [$p0, $a0, 0]);
$check('the same name twice is refused', $api('POST', 'customers', ['name' => 'Khaled'])[0], 422);
$api('POST', 'sales', ['date' => '2026-12-01', 'no' => 'K1', 'party' => 'Khaled', 'item_type' => ['No. 1'], 'item_qty' => ['1000'], 'item_rate' => ['10000'], 'delivered' => 'on']);
$api('POST', 'receipts/due', ['party_id' => $k['id'], 'date' => '2026-12-26', 'amount' => '20000']);
$check('the previous due is paid first', [$one()['paid'], (float) DB::table('allocations')->where('sale_id', DB::table('sales')->where('no', 'K1')->value('id'))->sum('amount'), $one()['delivered']], [20000, 0, 1000]);
$check('it cannot go below what is paid', $api('POST', 'customers', ['id' => $k['id'], 'name' => 'Khaled', 'previous' => '100'])[0], 422);
$api('POST', 'customers', ['id' => $k['id'], 'name' => 'Khaled Mia', 'previous' => '30000']);
$check('it can be corrected', array_column($api('GET', 'dues')[1]['rows'], 'due', 'name')['Khaled Mia'], 20000);
$api('POST', 'customers', ['name' => 'Khaled 2', 'previous' => '7000']);
$api('POST', 'parties/merge', ['id' => DB::table('parties')->where('name', 'Khaled 2')->value('id'), 'into' => $k['id']]);
$check('two previous dues become one', [array_column($api('GET', 'dues')[1]['rows'], 'due', 'name')['Khaled Mia'], DB::table('sales')->where(['customer_id' => $k['id'], 'opening' => true])->count()], [27000, 1]);
[, $l] = $api('GET', 'ledger');
$sum = fn (string $k) => array_sum(array_column($l['rows'], $k));
$check('the ledger holds every payment and bill once', [$sum('paid'), $sum('billed')], [(float) DB::table('entries')->where('kind', 'out')->sum('amount'), (float) DB::table('bills')->sum('amount')]);
$check('with the quantity of the work', array_sum(array_column(array_filter($l['rows'], fn ($x) => $x['name'] === 'Horun'), 'qty')), 100000);
$token = $user('field1');
$check('people without the page see no customers', [$api('GET', 'customers')[0], $api('GET', 'ledger')[0], $api('POST', 'customers', ['name' => 'x'])[0]], [403, 403, 403]);
$token = $boss;

// ---- goods, documents and tasks
$token = $boss;
$png = base64_encode("\x89PNG\r\n\x1a\nxxxx");
$g = fn (string $n) => array_values(array_filter($api('GET', 'goods')[1]['goods'], fn ($x) => $x['name'] === $n))[0] ?? null;
$check('goods are added with a photo', $api('POST', 'goods', ['name' => 'Spade', 'category' => 'Tools', 'vendor' => 'Bazar', 'qty' => '10', 'price' => '200', 'date' => $date, 'warranty_until' => '2027-06-01', 'document' => $png, 'document_name' => 'spade.png'])[0], 200);
$gid = $g('Spade')['id'];
$api('POST', 'goods/move', ['goods_id' => $gid, 'kind' => 'added', 'qty' => '10', 'price' => '300', 'date' => $date]);
$check('more of them averages the price', [$g('Spade')['total'], $g('Spade')['price']], [20, 250]);
$check('no more than the stock can go out', $api('POST', 'goods/move', ['goods_id' => $gid, 'kind' => 'issued', 'qty' => '21', 'person' => 'Rahim', 'date' => $date])[0], 422);
$api('POST', 'goods/move', ['goods_id' => $gid, 'kind' => 'issued', 'qty' => '8', 'person' => 'Rahim', 'place' => 'Kiln', 'date' => $date]);
$out = $api('GET', 'goods')[1]['out'][0];
$check('goods given out', [$out['person'], $out['qty'], $g('Spade')['stock'], $g('Spade')['issued']], ['Rahim', 8, 12, 8]);
$check('no more can come back than went out', $api('POST', 'goods/back', ['issue_id' => $out['id'], 'good' => '9', 'date' => $date])[0], 422);
$api('POST', 'goods/back', ['issue_id' => $out['id'], 'good' => '4', 'damaged' => '1', 'lost' => '1', 'date' => $date]);
$x = $g('Spade');
$check('they come back good, broken or lost', [$x['stock'], $x['issued'], $x['damaged'], $x['lost'], $api('GET', 'goods')[1]['out'][0]['back']], [16, 2, 1, 1, 6]);
$check('an issue with returns stays', $api('POST', 'goods/move/delete', ['id' => $out['id']])[0], 422);
$lost = array_values(array_filter($api('GET', 'goods')[1]['moves'], fn ($m) => $m['kind'] === 'lost'))[0]['id'];
$api('POST', 'goods/move/delete', ['id' => $lost]);
$check('a lost one that was found is out again', [$g('Spade')['lost'], $g('Spade')['issued']], [0, 3]);
$fid = $x['file_id'];
$check('the photo opens', $api('GET', "files/$fid")[1]['data'], $png);
$path = storage_path('app/private/documents/'.DB::table('files')->where('id', $fid)->value('file'));
$api('POST', 'goods/delete', ['id' => $gid]);
$check('goods go with their photo', [$g('Spade'), is_file($path)], [null, false]);

$api('POST', 'library/folder', ['name' => 'Licence']);
$lib = fn (array $q = []) => $api('GET', 'library', $q)[1];
$f1 = $lib()['folders'][0]['id'];
$api('POST', 'library/folder', ['name' => '2027', 'parent_id' => (string) $f1]);
$f2 = $lib(['folder' => (string) $f1])['folders'][0]['id'];
$check('the same folder twice is refused', $api('POST', 'library/folder', ['name' => 'licence'])[0], 422);
$check('a file goes into a folder', $api('POST', 'library/upload', ['folder_id' => (string) $f2, 'document' => $png, 'document_name' => 'trade licence.png'])[0], 200);
$check('a program is no document', $api('POST', 'library/upload', ['document' => base64_encode('MZ<script>')])[0], 422);
$check('the way to a folder', array_column($lib(['folder' => (string) $f2])['path'], 'name'), ['Licence', '2027']);
$file = $lib(['q' => 'trade'])['files'][0];
$check('search looks in every folder', $file['folder_id'], $f2);
$check('a folder does not go into itself', $api('POST', 'library/move', ['item_folder' => [(string) $f1], 'to' => (string) $f2])[0], 422);
$api('POST', 'library/move', ['item_file' => [(string) $file['id']], 'to' => '']);
$check('files move', array_column($lib()['files'], 'id'), [$file['id']]);
$api('POST', 'library/move', ['item_file' => [(string) $file['id']], 'to' => (string) $f2]);
$path = storage_path('app/private/documents/'.DB::table('files')->where('id', $file['id'])->value('file'));
$api('POST', 'library/delete', ['item_folder' => [(string) $f1]]);
$check('a folder is deleted with all in it', [DB::table('files')->count(), DB::table('folders')->count(), is_file($path)], [0, 0, false]);

$now = today()->toDateString();
$yes = today()->subDay()->toDateString();
$field = DB::table('users')->where('username', 'field1')->value('id');
$api('POST', 'tasks', ['text' => 'Pay electricity', 'date' => $yes]);
$api('POST', 'tasks', ['text' => 'Water the bricks', 'date' => $yes, 'repeats' => 'daily', 'who' => (string) $field]);
$api('POST', 'tasks', ['text' => 'Boss only', 'date' => $now, 'who' => 'other', 'person' => 'Lawyer']);
$api('POST', 'tasks', ['text' => 'Next month', 'date' => today()->addDays(40)->toDateString()]);
$t = fn (array $q = [], string $k = 'open') => array_column($api('GET', 'tasks', $q)[1][$k], 'on', 'text');
$check('late, daily and today’s tasks', $t(), ['Pay electricity' => $yes, 'Water the bricks' => $now, 'Boss only' => $now]);
$check('all tasks', isset($t(['show' => 'all'])['Next month']), true);
$check('one day has only its own', $t(['day' => today()->addDays(2)->toDateString()]), ['Water the bricks' => today()->addDays(2)->toDateString()]);
$daily = DB::table('tasks')->where('text', 'Water the bricks')->value('id');
$boss1 = DB::table('tasks')->where('text', 'Boss only')->value('id');
$api('POST', 'users', ['id' => $field, 'name' => 'Field', 'role' => 'employee', 'item_access' => ['deliveries', 'tasks']]);
$token = $user('field1');
$check('employees see their own tasks', array_keys($t()), ['Pay electricity', 'Water the bricks']);
$check('and finish them', [$api('POST', 'tasks/done', ['id' => (string) $daily, 'date' => $now])[0], array_keys($t()), array_keys($t([], 'done'))], [200, ['Pay electricity'], ['Water the bricks']]);
$check('but not those of others', $api('POST', 'tasks/done', ['id' => (string) $boss1, 'date' => $now])[0], 422);
$check('employees add no tasks, goods or documents', [$api('POST', 'tasks', ['text' => 'x', 'date' => $now])[0], $api('GET', 'goods')[0], $api('GET', 'library')[0], $api('POST', 'library/delete', [])[0]], [403, 403, 403, 403]);
$token = $boss;
$check('the daily task comes back tomorrow', $t(['show' => 'all'])['Water the bricks'], today()->addDay()->toDateString());
$api('POST', 'tasks/done', ['id' => (string) $daily, 'date' => $now, 'undo' => 'yes']);
$check('a mistake is undone', isset($t()['Water the bricks']), true);

// ---- vehicles and fares
$api('POST', 'vehicles', ['name' => 'Dhaka Tolly 12-34', 'driver' => 'Taher']);
$check('the same vehicle twice is refused', $api('POST', 'vehicles', ['name' => 'dhaka tolly 1234'])[0], 422);
$cars = fn (array $q = []) => $api('GET', 'vehicles', $q)[1];
$car = (string) $cars()['vehicles'][0]['id'];
$cash = $inHand();
foreach ([['income', '3000'], ['expense', '1400'], ['took', '500'], ['gave', '200']] as [$kind, $amount]) {
    $api('POST', 'vehicles/entries', ['kind' => $kind, 'amount' => $amount, 'date' => $kind === 'income' ? $yes : $now, 'vehicle_id' => $car]);
}
$check('income, costs and the owner’s money', [$cars()['total'], $cars()['balance']], [['income' => 3000, 'expense' => 1400, 'took' => 500, 'gave' => 200], 1300]);
$check('the owner’s money belongs to no vehicle', [$cars()['vehicles'][0]['income'], $cars(['vehicle' => $car])['rows'][0]['kind'], count($cars(['vehicle' => $car])['rows'])], [3000, 'expense', 2]);
$check('one day, and the balance before it', [$cars(['from' => $yes, 'to' => $yes])['total']['expense'], $cars(['from' => $yes, 'to' => $yes])['balance'], $cars(['from' => $now])['balance']], [0, 3000, 1300]);
$check('the cash book is not touched', $inHand(), $cash);
$sid = DB::table('deliveries')->value('sale_id');
DB::table('deliveries')->insert(['sale_id' => $sid, 'date' => $now, 'vehicle' => 'DHAKA TOLLY 1234', 'fare' => 800]);
$check('the fare of a delivery counts as income', [$cars()['total']['income'], $cars()['vehicles'][0]['trips']], [3800, 2]);
$api('POST', 'vehicles', ['id' => $car, 'name' => 'Tolly 7', 'active' => 'on']);
$check('its deliveries stay with a renamed vehicle', $cars()['vehicles'][0]['income'], 3800);
$check('a vehicle with a khata stays', $api('POST', 'vehicles/delete', ['id' => $car])[0], 422);
$check('income needs a vehicle', $api('POST', 'vehicles/entries', ['kind' => 'income', 'amount' => '5', 'date' => $now])[0], 422);
DB::table('sales')->where('id', $sid)->update(['address' => 'Boro Bazar, Birampur']);
$check('addresses of challans are offered', in_array('Boro Bazar, Birampur', array_column($api('GET', 'fares')[1]['rows'], 'place')), true);
$check('a fare is saved once', [$api('POST', 'fares', ['place' => 'Birampur', 'fare' => '1500'])[0], $api('POST', 'fares', ['place' => 'birampur', 'fare' => '1'])[0]], [200, 422]);
$check('the usual fare of an address', App\Http\Controllers\VehicleController::withFare([['address' => 'Boro Bazar, Birampur', 'area' => null], ['address' => null, 'area' => null]]), [['address' => 'Boro Bazar, Birampur', 'area' => null, 'usual_fare' => 1500], ['address' => null, 'area' => null]]);
$token = $user('field1');
$check('employees see no vehicle khata', [$api('GET', 'vehicles')[0], $api('POST', 'fares', ['place' => 'x', 'fare' => '1'])[0]], [403, 403]);
$token = $boss;

// ---- raw materials stay within the stock
$mat = fn (string $n) => array_values(array_filter($api('GET', 'materials')[1]['materials'], fn ($x) => $x['name'] === $n))[0] ?? null;
$sand = $mat('Sand');
$put = fn (string $kind, string $n) => $api('POST', 'materials/move', ['material_id' => (string) $sand['id'], 'kind' => $kind, 'qty' => $n, 'date' => $date])[0];
$check('no more than the stock can be used', [$put('used', (string) ($sand['stock'] + 3)), $put('added', '10'), $put('used', '4')], [422, 200, 200]);
$check('the rest stays', $mat('Sand')['stock'], $sand['stock'] + 6);
$check('a material with records stays', $api('POST', 'materials/delete', ['id' => (string) $sand['id']])[0], 422);
$api('POST', 'materials', ['name' => 'Mistake', 'unit' => '2', 'category' => 'sand']);
$check('one added by mistake goes', [$api('POST', 'materials/delete', ['id' => (string) $mat('Mistake')['id']])[0], $mat('Mistake')], [200, null]);

// ---- loans, phone numbers and weather
$lp = fn (string $n) => array_values(array_filter($api('GET', 'loans')[1]['people'], fn ($x) => $x['name'] === $n))[0] ?? null;
$lend = fn (array $x) => $api('POST', 'loans', $x + ['date' => $now, 'party' => 'Palash Loan']);
$cash = $inHand();
$lend(['kind' => 'loan_given', 'amount' => '5000', 'cash' => 'on', 'phone' => '01712345678', 'place' => 'Baridhara']);
$check('money lent leaves the cash', [$inHand(), $lp('Palash Loan')['net'], $lp('Palash Loan')['phone']], [$cash - 5000, 5000, '01712345678']);
$check('no more comes back than was lent', $lend(['kind' => 'loan_back', 'amount' => '5001', 'cash' => 'on'])[0], 422);
$lend(['kind' => 'loan_back', 'amount' => '2000', 'cash' => 'on']);
$check('a part comes back', [$inHand(), $lp('Palash Loan')['net']], [$cash - 3000, 3000]);
$owed = App\Http\Controllers\LoanController::owed();
$lend(['kind' => 'loan_in', 'amount' => '90000', 'party' => 'Baten Loan']);
$check('an old debt does not touch the cash', [$inHand(), $lp('Baten Loan')['net'], App\Http\Controllers\LoanController::owed() - $owed], [$cash - 3000, -90000, 90000]);
$old = $api('GET', 'loans/'.$lp('Baten Loan')['id'])[1]['rows'][0];
$check('nor after it is changed', [$api('POST', 'entries', ['id' => (string) $old['id'], 'account' => 'old', 'kind' => 'in', 'category' => 'loan_in', 'party' => 'Baten Loan', 'amount' => '80000', 'date' => $now])[0], $inHand(), $lp('Baten Loan')['net']], [200, $cash - 3000, -80000]);
$check('other lines cannot hide outside the cash book', $api('POST', 'entries', ['account' => 'old', 'kind' => 'out', 'category' => 'loan_given', 'amount' => '5', 'date' => $now])[0], 422);
$check('season advances do not list it', in_array('Baten Loan', array_column($api('GET', 'advances')[1]['rows'], 'party_name')), false);

$api('POST', 'phones', ['name' => 'Mechanic', 'phone' => '০১৭১১২২৩৩৪৪', 'job' => 'Pump repair']);
$book = $api('GET', 'phones')[1];
$check('the phone book', [$book['saved'][0]['phone'], in_array('Palash Loan', array_column($book['people'], 'name'))], ['০১৭১১২২৩৩৪৪', true]);
$check('words are no phone number', $api('POST', 'phones', ['name' => 'X', 'phone' => 'abc'])[0], 422);
$check('a number is deleted', [$api('POST', 'phones/delete', ['id' => (string) $book['saved'][0]['id']])[0], $api('GET', 'phones')[1]['saved']], [200, []]);

$asked = 0;
$start = intdiv(time(), 3600) * 3600;
$step = fn (int $h, float $t, float $rain, string $k) => ['time' => gmdate('Y-m-d\TH:i:s\Z', $start + $h * 3600), 'data' => ['instant' => ['details' => ['air_temperature' => $t, 'relative_humidity' => 70, 'wind_speed' => 5]], $k => ['summary' => ['symbol_code' => $rain ? 'rain' : 'clearsky_day'], 'details' => ['precipitation_amount' => $rain]]]];
$series = array_map(fn ($h) => $step($h, 20 + $h % 5, $h === 30 ? 4 : 0, 'next_1_hours'), range(0, 47));
Illuminate\Support\Facades\Http::fake(function ($q) use (&$asked, $series) {
    $asked++;
    return Illuminate\Support\Facades\Http::response($q->hasHeader('User-Agent', config('brickfield.weather_agent')) ? ['properties' => ['timeseries' => $series]] : [], 200, ['Expires' => gmdate('D, d M Y H:i:s').' GMT']);
});
$check('no weather before the terms are accepted', [$api('GET', 'weather')[1]['forecast'], $api('POST', 'weather', ['place' => 'dinajpur'])[0], $asked], [null, 422, 0]);
$api('POST', 'weather', ['place' => 'dinajpur', 'agree' => 'on']);
$w = $api('GET', 'weather')[1];
$api('GET', 'weather');
$check('the forecast is kept, not asked for again', [$w['place']['name'], $w['forecast']['now']['temp'], $w['forecast']['now']['wind'], count($w['forecast']['hours']), $asked], ['Dinajpur', 20, 18, 24, 1]);
$check('rain in the next two days', [$w['forecast']['soon']['rain'], $w['forecast']['soon']['from']['rain'], array_sum(array_column($w['forecast']['days'], 'rain')) <= 4], [4, 4, true]);
$check('a made-up place is refused', $api('POST', 'weather', ['place' => 'app.key'])[0], 422);
$token = $user('field1');
$check('employees see the weather, not loans or numbers', [$api('GET', 'weather')[0], $api('POST', 'weather', ['place' => 'dhaka'])[0], $api('GET', 'loans')[0], $api('GET', 'phones')[0]], [200, 403, 403, 403]);
$token = $boss;

// ---- payroll
$pr = fn (string $n, string $m = '2026-11') => array_values(array_filter($api('GET', 'payroll', ['month' => $m])[1]['rows'], fn ($x) => $x['name'] === $n))[0] ?? null;
$salary = fn (string $d, string $v) => $api('POST', 'entries', ['kind' => 'out', 'category' => 'salary', 'party' => 'Rahman Payroll (Staff)', 'particulars' => 'Rahman Payroll advance', 'account' => 'direct', 'amount' => $v, 'date' => $d])[0];
$api('POST', 'payroll/staff', ['party' => 'Rahman Payroll', 'designation' => 'Guard', 'base' => '9000', 'start_month' => '2026-11']);
$rid = (string) $pr('Rahman Payroll')['id'];
$check('nobody is on the payroll twice, or before starting', [$api('POST', 'payroll/staff', ['party' => 'Rahman Payroll', 'base' => '1'])[0], $pr('Rahman Payroll', '2026-10')], [422, null]);
$salary('2026-11-10', '2000');
$api('POST', 'payroll/edit', ['id' => $rid, 'month' => '2026-11', 'absent' => '2', 'bonus' => '500', 'cut' => '100']);
$x = $pr('Rahman Payroll');
$check('the salary is worked out', [$x['absent_cut'], $x['net'], $x['taken'], $x['left']], [600, 8800, 2000, 6800]);
$check('cuts stay below the salary', $api('POST', 'payroll/edit', ['id' => $rid, 'month' => '2026-11', 'cut' => '9001'])[0], 422);
$cash = $inHand();
$pay = fn (string $m, array $more = []) => $api('POST', 'payroll/pay', $more + ['item_id' => [$rid], 'month' => $m, 'date' => $now, 'cash' => 'on'])[0];
$check('the tick pays only what is left', [$pay('2026-11'), $inHand(), $pr('Rahman Payroll')['paid'], $pr('Rahman Payroll')['left']], [200, $cash - 6800, 6800, 0]);
$check('a second tick pays nothing', [$pay('2026-11'), $inHand()], [200, $cash - 6800]);
$e = DB::table('entries')->where('source', 'payroll')->first();
$check('its money cannot be changed behind it', [$api('POST', 'entries/delete', ['id' => (string) $e->id])[0], $api('POST', 'payments/delete', ['entry_id' => (string) $e->id])[0], $api('POST', 'payroll/edit', ['id' => $rid, 'month' => '2026-11'])[0]], [422, 422, 422]);
$check('November paid in December is not an advance for December', $pr('Rahman Payroll', '2026-12')['taken'], 0);
$salary('2026-11-29', '10000');
$check('money given after the tick counts for the next month', [$pr('Rahman Payroll', '2026-12')['taken'], $pr('Rahman Payroll', '2026-12')['left'], $pr('Rahman Payroll', '2026-12')['ahead']], [10000, 0, 1000]);
$api('POST', 'payroll/staff', ['id' => $rid, 'base' => '12000', 'start_month' => '2026-11', 'active' => 'on']);
$check('a raise leaves paid months alone', [$pr('Rahman Payroll')['base'], $pr('Rahman Payroll', '2026-12')['base']], [9000, 12000]);
$api('POST', 'payroll/staff', ['id' => $rid, 'base' => '9000', 'start_month' => '2026-11', 'active' => 'on']);
$pay('2026-12');
$check('what was paid ahead moves on', [$pr('Rahman Payroll', '2027-01')['taken'], $pr('Rahman Payroll', '2027-01')['left']], [1000, 8000]);
$undo = fn (string $m) => $api('POST', 'payroll/undo', ['id' => $rid, 'month' => $m])[0];
$check('ticks go back one by one, with the money', [$undo('2026-11'), $undo('2026-12'), $undo('2026-11'), $inHand() - $cash, $pr('Rahman Payroll')['left']], [422, 200, 200, 0, 0]);
$bank = ['method' => 'bank', 'bank_name' => 'Sonali Bank', 'bank_branch' => 'Hakimpur', 'account_name' => 'Rahman', 'account_no' => '0012345'];
$check('a bank transfer needs an account', $api('POST', 'payroll/edit', ['id' => $rid, 'month' => '2027-01', 'method' => 'bank', 'bank_name' => 'Sonali Bank'])[0], 422);
$api('POST', 'payroll/edit', ['id' => $rid, 'month' => '2027-01'] + $bank);
$cash = $inHand();
$left = $pr('Rahman Payroll', '2027-01')['left'];
$pay('2027-01');
$x = $pr('Rahman Payroll', '2027-01');
$check('a bank transfer leaves the cash alone', [$inHand(), $x['paid'], $x['account_no'], DB::table('entries')->where('source', 'payroll')->value('account')], [$cash, $left, '0012345', 'direct']);
$api('POST', 'payroll/staff', ['id' => $rid, 'base' => '9000', 'start_month' => '2026-11', 'active' => 'on', 'method' => 'cash']);
$check('a paid month keeps the way it was paid', [$pr('Rahman Payroll', '2027-01')['method'], $pr('Rahman Payroll', '2027-02')['method']], ['bank', null]);
$token = $user('field1');
$check('employees see no salaries', $api('GET', 'payroll')[0], 403);
$token = $boss;

// ---- payables and receivables
$owe = function (string $n) use ($api) { $all = $api('GET', 'payables')[1]; $o = []; foreach ($all['rows'] as $x) { if ($x['name'] === $n) { $o[$x['kind']] = $x['amount']; } } foreach ($all['people'] as $x) { if ($x['name'] === $n && $x['net']) { $o['loan'] = $x['net']; } } ksort($o); return $o; };
$check('loans are in both lists with their side', [$owe('Palash Loan'), $owe('Baten Loan')], [['loan' => 3000], ['loan' => -80000]]);
$pid = DB::table('parties')->insertGetId(['name' => 'Bill Man', 'type' => 'majee', 'created_at' => now()]);
$line = fn (array $x) => DB::table('entries')->insert($x + ['date' => $now, 'kind' => 'out', 'account' => 'cash', 'category' => 'majee', 'party_id' => $pid, 'particulars' => 'x']);
$line(['amount' => 5000]);
$check('a payment without a bill is no debt', $owe('Bill Man'), []);
DB::table('bills')->insert(['date' => $now, 'party_id' => $pid, 'category' => 'majee', 'description' => 'x', 'amount' => 12000]);
$check('the unpaid part of a bill is to pay', $owe('Bill Man'), ['bill' => -7000]);
$line(['kind' => 'in', 'category' => 'loan_in', 'amount' => 900]);
$check('a loan does not mix with the bill', $owe('Bill Man'), ['bill' => -7000, 'loan' => -900]);
$rows = $api('GET', 'payables')[1]['rows'];
$check('customer dues agree with the overview', round(array_sum(array_map(fn ($x) => $x['kind'] === 'due' ? $x['amount'] : 0, $rows)), 2), round($api('GET', 'overview')[1]['dues'], 2));
$token = $user('field1');
$check('employees do not see it', $api('GET', 'payables')[0], 403);
$token = $boss;

// ---- entries with a repayment date and witnesses
$new = ['kind' => 'loan_given', 'party' => 'Witness Man', 'amount' => '1000', 'cash' => 'on', 'return_on' => today()->addDays(30)->toDateString(), 'witness1' => 'Kakon', 'witness2' => 'Saiful', 'note' => 'For a cow'];
$check('it can not come back before it was given', $lend(['return_on' => $yes] + $new)[0], 422);
$lend($new);
$who = (string) $lp('Witness Man')['id'];
$e = $api('GET', "loans/$who")[1]['rows'][0];
$check('repayment date, witnesses and reason', [$e['return_on'], $e['witness1'], $e['witness2'], $e['particulars'], $lp('Witness Man')['return_on']], [$new['return_on'], 'Kakon', 'Saiful', 'For a cow', $new['return_on']]);
$cash = $inHand();
$fix = ['id' => (string) $e['id'], 'amount' => '1500'] + $new;
$check('an entry is corrected, not doubled', [$lend($fix)[0], $lp('Witness Man')['net'], $inHand()], [200, 1500, $cash - 500]);
$lend(['kind' => 'loan_back', 'party_id' => $who, 'amount' => '1200', 'cash' => 'on']);
$check('it can not become less than what came back', [$lend(['amount' => '1100'] + $fix)[0], $api('POST', 'loans/delete', ['id' => (string) $e['id']])[0]], [422, 422]);
$back = $api('GET', "loans/$who")[1]['rows'][1];
$check('entries are deleted one by one', [$api('POST', 'loans/delete', ['id' => (string) $back['id']])[0], $api('POST', 'loans/delete', ['id' => (string) $e['id']])[1]['go'] ?? null, $inHand(), DB::table('loan_details')->where('entry_id', $e['id'])->count()], [200, '/payables', $cash + 1000, 0]);
$check('other entries are not deleted here', $api('POST', 'loans/delete', ['id' => (string) DB::table('entries')->where('category', 'sale')->value('id')])[0], 422);

echo $failed ? "\n$failed checks failed.\n" : "\nAll checks passed.\n";
exit($failed ? 1 : 0);
