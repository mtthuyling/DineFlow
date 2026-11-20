<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use JsonException;
use Symfony\Component\HttpFoundation\Response;

class ValidateJsonBody
{
    public function handle(Request $request, Closure $next): Response
    {
        $body = $request->getContent();
        if ($request->isJson() && $body !== '') {
            try {
                json_decode($body, flags: JSON_THROW_ON_ERROR);
            } catch (JsonException) {
                abort(400, 'Malformed JSON request body.');
            }
        }

        return $next($request);
    }
}
