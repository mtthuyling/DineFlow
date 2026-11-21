<?php

namespace App\Http\Middleware;

use App\Orders\TableParticipation;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveTableParticipant
{
    public function handle(Request $request, Closure $next): Response
    {
        app(TableParticipation::class)->resolve($request);

        return $next($request);
    }
}
