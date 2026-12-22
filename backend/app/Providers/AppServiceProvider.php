<?php

namespace App\Providers;

use App\Models\User;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // A person whose access is turned off is signed out at once
        Sanctum::authenticateAccessTokensUsing(fn ($token, bool $valid) => $valid && $token->tokenable instanceof User && $token->tokenable->active);
    }
}
