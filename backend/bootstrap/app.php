<?php

use App\Http\Middleware\Access;
use App\Http\Middleware\Language;
use App\Http\Middleware\Role;
use App\Support\Problem;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(api: __DIR__.'/../routes/api.php', commands: __DIR__.'/../routes/console.php', health: '/up')
    ->withMiddleware(function (Middleware $m): void {
        $m->alias(['role' => Role::class, 'access' => Access::class]);
        $m->append(Language::class);
        $m->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $e): void {
        $e->shouldRenderJsonWhen(fn () => true);
        $e->dontReport([Problem::class]);
        $e->render(fn (Problem $x) => response()->json(['error' => $x->getMessage()], 422));
        $e->render(fn (AuthenticationException $x) => response()->json(['error' => __('You are signed out. Sign in again.')], 401));
        $e->render(function (QueryException $x) {
            $text = [1062 => 'That name or number is already used.', 1451 => 'This is used by other records, so it can’t be removed.', 1264 => 'That number is too large.'][$x->errorInfo[1] ?? 0] ?? null;
            return $text ? response()->json(['error' => __($text)], 422) : null;
        });
    })->create();
