<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/** People who can sign in, and their shifts. Only the CEO gets here, except to change their own password. */
class UserController extends Controller
{
    public function index()
    {
        return [
            'users' => User::whereNull('removed_at')->orderByRaw("field(role,'ceo','manager','accountant','employee')")->orderBy('name')->get()
                ->map(fn (User $u) => ['access' => $u->pages(), 'custom' => $u->role !== 'ceo' && $u->access !== null] + $u->only('id', 'name', 'username', 'role', 'active', 'designation', 'phone', 'joined_on', 'shift_id', 'weekends', 'photo')),
            'usual' => config('brickfield.access_of'),
            'shifts' => DB::table('shifts')->orderBy('start_time')->get(),
        ];
    }

    public function save(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $role = $in->str('role');
        if (! in_array($role, config('brickfield.roles'), true)) {
            throw new Problem('Choose a role.');
        }
        $days = array_values(array_unique(array_filter($in->list('item_weekend'), fn ($d) => is_string($d) && preg_match('/^[0-6]$/', $d))));
        sort($days);
        $row = [
            'name' => $in->need('name', 'a name'), 'role' => $role, 'designation' => $in->opt('designation', 120), 'phone' => $in->opt('phone', 30),
            'joined_on' => $in->str('joined_on') === '' ? null : $in->date('joined_on'), 'weekends' => implode(',', $days), 'active' => $in->str('active') !== 'no',
        ];
        // Without a list, or with the usual one, the person follows the role
        $pages = array_values(array_intersect(config('brickfield.access'), array_filter($in->list('item_access'), 'is_string')));
        $row['access'] = $role === 'ceo' || ! $r->has('item_access') || $pages === config('brickfield.access_of')[$role] ? null : $pages;
        $row += self::photo($r);
        if (! $id) {
            $row += ['username' => AuthController::username($in), 'password' => AuthController::password($r)];
        }
        return Khata::save(function () use ($in, $id, $row) {
            $row['shift_id'] = $in->id('shift_id') ? Khata::find('shifts', $in->id('shift_id'), 'Choose a shift from the list.')->id : null;
            if ($id) {
                $u = $this->user($id);
                if ($row['role'] === 'ceo' && $u->role !== 'ceo') {
                    throw new Problem('There is only one CEO account.');
                }
                if ($id === auth()->id() && ($row['role'] !== 'ceo' || ! $row['active'])) {
                    throw new Problem('You can’t remove your own CEO access.');
                }
                $u->update($row);
                if (! $row['active']) {
                    $u->tokens()->delete();
                }
            } else {
                if ($row['role'] === 'ceo') {
                    throw new Problem('There is only one CEO account.');
                }
                User::create($row);
            }
            Khata::log($id ? 'changed' : 'added', 'user', "{$row['name']}, {$row['role']}");
            return Khata::ok('User saved.');
        });
    }

    /** A new username, a new password, or both. The person is signed out everywhere. */
    public function credentials(Request $r)
    {
        $in = new Input($r);
        $row = ['username' => AuthController::username($in)];
        if ($in->str('password') !== '') {
            $row['password'] = AuthController::password($r);
        }
        return Khata::save(function () use ($in, $row) {
            $u = $this->user($in->id());
            $u->update($row);
            $u->tokens()->when($u->id === auth()->id(), fn ($q) => $q->where('id', '!=', auth()->user()->currentAccessToken()->id))->delete();
            Khata::log('changed', 'sign-in details', $u->name);
            return Khata::ok('Sign-in details saved.');
        });
    }

    /** Takes a person off the list. Their name stays on everything they recorded. */
    public function delete(Request $r)
    {
        return Khata::save(function () use ($r) {
            $u = $this->user((new Input($r))->id());
            if ($u->id === auth()->id()) {
                throw new Problem('You can’t remove your own CEO access.');
            }
            Khata::log('deleted', 'user', "$u->name, $u->role");
            $u->tokens()->delete();
            $u->update(['active' => false, 'removed_at' => now(), 'photo' => null, 'username' => "removed#$u->id"]); // frees the username
            return Khata::ok('User removed.');
        });
    }

    public function saveShift(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $row = ['name' => $in->need('name', 'the shift name', 60), 'start_time' => $in->str('start_time'), 'end_time' => $in->str('end_time')];
        foreach (['start_time', 'end_time'] as $k) {
            if (! preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $row[$k])) {
                throw new Problem('Enter the start and end time.');
            }
        }
        return Khata::save(function () use ($id, $row) {
            $id ? DB::table('shifts')->where('id', $id)->update($row) : DB::table('shifts')->insert($row);
            Khata::log($id ? 'changed' : 'added', 'shift', $row['name']);
            return Khata::ok('Shift saved.');
        });
    }

    public function deleteShift(Request $r)
    {
        return Khata::save(function () use ($r) {
            $s = Khata::find('shifts', (new Input($r))->id(), 'Already deleted.');
            if (User::where('shift_id', $s->id)->whereNull('removed_at')->exists()) {
                throw new Problem('People are on this shift. Move them to another shift first.');
            }
            DB::table('shifts')->where('id', $s->id)->delete();
            Khata::log('deleted', 'shift', $s->name, $s);
            return Khata::ok('Deleted.');
        });
    }

    /** Your own profile. The CEO changes everything here; other people change their phone and photo. */
    public function ownProfile(Request $r)
    {
        $in = new Input($r);
        $u = $r->user();
        $row = ['phone' => $in->opt('phone', 30)] + self::photo($r);
        if ($u->role === 'ceo') {
            $row += ['name' => $in->need('name', 'a name'), 'designation' => $in->opt('designation', 120), 'username' => AuthController::username($in)];
            $old = $r->input('current');
            if ($row['username'] !== $u->username && (! is_string($old) || ! Hash::check($old, $u->password))) {
                throw new Problem('To change the sign-in email or username, enter your current password.');
            }
        }
        return Khata::save(function () use ($u, $row) {
            $u->update($row);
            Khata::log('changed', 'profile', $u->name);
            return Khata::ok('Profile saved.');
        });
    }

    public function ownPassword(Request $r)
    {
        $u = $r->user();
        $old = $r->input('current');
        if (! is_string($old) || ! Hash::check($old, $u->password)) {
            throw new Problem('The current password is wrong.');
        }
        $u->update(['password' => AuthController::password($r)]);
        $u->tokens()->where('id', '!=', $u->currentAccessToken()->id)->delete();
        Khata::log('changed', 'sign-in details', $u->name);
        return Khata::ok('Password changed.');
    }

    /** A new photo, a removed one, or nothing when it stays the same. */
    private static function photo(Request $r): array
    {
        $photo = $r->input('photo');
        if (! is_string($photo) || $photo === '') {
            return [];
        }
        if ($photo === 'none') {
            return ['photo' => null];
        }
        if (strlen($photo) < 60000 && preg_match('#^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$#', $photo)) {
            return ['photo' => $photo];
        }
        throw new Problem('This photo could not be used. Choose another one.');
    }

    private function user(?int $id): User
    {
        return User::whereNull('removed_at')->lockForUpdate()->find($id) ?? throw new Problem('User not found.');
    }
}
