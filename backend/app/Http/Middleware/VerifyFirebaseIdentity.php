<?php

namespace App\Http\Middleware;

use App\Auth\FirebaseTokenVerifier;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyFirebaseIdentity
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();
        abort_unless(is_string($token) && $token !== '', 401);
        $request->attributes->set('firebase_identity', app(FirebaseTokenVerifier::class)->verify($token));

        return $next($request);
    }
}
