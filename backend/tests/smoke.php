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

echo $failed ? "\n$failed checks failed.\n" : "\nAll checks passed.\n";
exit($failed ? 1 : 0);
