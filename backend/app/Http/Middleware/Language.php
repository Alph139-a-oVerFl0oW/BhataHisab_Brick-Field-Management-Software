<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Answers in Bangla or English, as chosen on the website. */
class Language
{
    public function handle(Request $request, Closure $next)
    {
        app()->setLocale(str_starts_with((string) $request->header('Accept-Language'), 'bn') ? 'bn' : 'en');
        return $next($request);
    }
}
