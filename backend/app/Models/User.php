<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens;

    protected $fillable = ['name', 'username', 'password', 'role', 'active'];
    protected $hidden = ['password'];
    protected $casts = ['active' => 'boolean', 'password' => 'hashed'];
}
