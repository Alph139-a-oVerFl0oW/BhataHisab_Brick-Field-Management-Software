<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Schema;

class AuthController extends Controller
{
    private const WAIT = 900;

    public function status()
    {
        return ['ready' => Schema::hasTable('users') && User::exists(), 'version' => config('brickfield.version')];
    }

    /** Creates the tables and the owner account. Works once. */
    public function setup(Request $r)
    {
        $in = new Input($r);
        $code = (string) config('brickfield.setup_code');
        if (strlen($code) < 12) {
            throw new Problem('Set SETUP_CODE in the backend .env file first, with 12 letters or more.');
        }
        $this->limit('setup');
        if (! hash_equals($code, $in->str('code'))) {
            RateLimiter::hit('setup', self::WAIT);
            throw new Problem('The setup code is wrong.');
        }
        $name = $in->need('name', 'your name');
        $username = self::username($in);
        $password = self::password($r);
        Artisan::call('migrate', ['--force' => true]);

        $user = DB::transaction(function () use ($in, $name, $username, $password) {
            DB::table('settings')->where('key', 'cash_lock')->lockForUpdate()->first();
            if (User::exists()) {
                throw new Problem('A CEO account already exists. Sign in instead.');
            }
            if ($company = $in->opt('company', 120)) {
                DB::table('settings')->where('key', 'company')->update(['value' => $company]);
            }
            return User::create(['name' => $name, 'username' => $username, 'password' => $password, 'role' => 'ceo', 'active' => true]);
        });
        return $this->token($user);
    }

    public function login(Request $r)
    {
        $in = new Input($r);
        $username = mb_strtolower($in->str('username', 80));
        $key = 'login:'.$username;
        $this->limit($key);
        $user = Schema::hasTable('users') ? User::where('username', $username)->where('active', true)->first() : null;
        $password = $r->input('password');
        if (! $user || ! is_string($password) || ! Hash::check($password, $user->password)) {
            RateLimiter::hit($key, self::WAIT);
            throw new Problem('Username or password is wrong.');
        }
        RateLimiter::clear($key);
        $user->tokens()->where('expires_at', '<', now())->delete();
        return $this->token($user);
    }

    public function logout(Request $r)
    {
        $r->user()->currentAccessToken()->delete();
        return Khata::ok('Signed out.');
    }

    public function me(Request $r)
    {
        return ['user' => $r->user()->only('id', 'name', 'username', 'role', 'designation', 'photo', 'phone') + ['access' => $r->user()->pages()], 'settings' => Khata::settings(), 'season' => Khata::season(),
            'seasons' => DB::table('seasons')->orderByDesc('start_date')->get(['id', 'name']), 'covered' => DB::table('seasons')->where('start_date', '<=', today()->toDateString())->where('end_date', '>=', today()->toDateString())->exists()];
    }

    /** GitHub calls this after uploading new code, to add new tables. */
    public function migrate(Request $r)
    {
        $key = (string) config('brickfield.deploy_key');
        $this->limit('deploy');
        if (strlen($key) < 24 || ! hash_equals($key, (string) $r->header('X-Deploy-Key'))) {
            RateLimiter::hit('deploy', self::WAIT);
            abort(403);
        }
        if (function_exists('opcache_reset')) {
            @opcache_reset();
        }
        // Before the first setup there is nothing to update
        return ['ok' => Schema::hasTable('migrations') ? Artisan::call('migrate', ['--force' => true]) === 0 : true];
    }

    private function token(User $u): array
    {
        $days = config('brickfield.session_days');
        return ['token' => $u->createToken('website', ['*'], now()->addDays($days))->plainTextToken, 'days' => $days];
    }

    private function limit(string $key): void
    {
        if (RateLimiter::tooManyAttempts($key, 8)) {
            throw new Problem('Too many wrong tries. Wait 15 minutes, then try again.');
        }
    }

    public static function username(Input $in): string
    {
        $u = mb_strtolower($in->str('username', 80));
        return preg_match('/^[a-z0-9._@+-]{3,80}$/', $u) ? $u : throw new Problem('Username needs 3 or more letters or numbers, without spaces.');
    }

    public static function password(Request $r): string
    {
        $p = $r->input('password');
        return is_string($p) && mb_strlen($p) >= 8 && strlen($p) <= 72 ? $p : throw new Problem('Password needs 8 characters or more, and at most 72.');
    }
}
