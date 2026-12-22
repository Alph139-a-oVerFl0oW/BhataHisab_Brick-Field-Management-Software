<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class Role
{
    public function handle(Request $request, Closure $next, string ...$roles)
    {
        if (! in_array($request->user()?->role, $roles, true)) {
            return response()->json(['error' => __('Your account can’t do this. Ask the CEO.')], 403);
        }
        return $next($request);
    }
}
