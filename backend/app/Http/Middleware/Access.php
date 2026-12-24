<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Lets a person through when the CEO gave them at least one of these pages. */
class Access
{
    public function handle(Request $request, Closure $next, string ...$pages)
    {
        if (! $request->user()?->opens(...$pages)) {
            return response()->json(['error' => __('Your account can’t do this. Ask the CEO.')], 403);
        }
        return $next($request);
    }
}
