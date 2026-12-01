<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireRestaurantHost
{
    public function handle(Request $request, Closure $next): Response
    {
        $host = config('dineflow.restaurant_host');
        if (! $host && app()->environment('production')) {
            $host = parse_url((string) config('app.url'), PHP_URL_HOST);
            abort_unless(is_string($host) && $host !== '', 503);
        }
        abort_if($host && strcasecmp($request->getHost(), $host) !== 0, 404);

        return $next($request);
    }
}
