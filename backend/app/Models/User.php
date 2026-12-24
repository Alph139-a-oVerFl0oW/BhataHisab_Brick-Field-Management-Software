<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens;

    protected $fillable = ['name', 'username', 'password', 'role', 'active', 'designation', 'phone', 'joined_on', 'shift_id', 'weekends', 'photo', 'removed_at', 'access'];
    protected $hidden = ['password'];
    protected $casts = ['active' => 'boolean', 'password' => 'hashed', 'access' => 'array'];

    /** The pages this person can open. The CEO always opens everything. */
    public function pages(): array
    {
        $all = config('brickfield.access');
        return $this->role === 'ceo' ? $all : array_values(array_intersect($all, $this->access ?? config('brickfield.access_of')[$this->role] ?? []));
    }

    public function opens(string ...$pages): bool
    {
        return (bool) array_intersect($pages, $this->pages());
    }
}
