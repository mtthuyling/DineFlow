<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Kreait\Firebase\Contract\AppCheck;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class VerifyAppAttestation
{
    public function handle(Request $request, Closure $next): Response
    {
        $mode = config('dineflow.app_check_mode');
        abort_unless(in_array($mode, ['off', 'monitor', 'enforce'], true), 503);
        if ($mode === 'off') {
            return $next($request);
        }
        $status = 'missing';
        $token = $request->header('X-Firebase-AppCheck');
        if (is_string($token) && $token !== '') {
            try {
                $verified = app(AppCheck::class)->verifyToken($token);
                $allowed = config('dineflow.app_check_app_ids');
                // Chỉ chấp nhận app đã được cấu hình trong cùng project.
                $status = $allowed !== [] && in_array($verified->appId, $allowed, true) ? 'valid' : 'invalid';
            } catch (Throwable) {
                $status = 'invalid';
            }
        }
        $request->attributes->set('app_check_status', $status);
        if ($mode === 'enforce' && $status !== 'valid') {
            return response()->json(['code' => 'app_check_required', 'message' => 'App verification required.'], 403)
                ->header('Cache-Control', 'no-store');
        }

        $response = $next($request);
        $response->headers->set('X-DineFlow-AppCheck', $status);

        return $response;
    }
}
