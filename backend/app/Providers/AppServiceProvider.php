<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Kreait\Firebase\Contract\AppCheck;
use Kreait\Firebase\Contract\Auth;
use Kreait\Firebase\Contract\Messaging;
use Kreait\Firebase\Factory;
use Throwable;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // Many authenticated diners and staff share the same restaurant Wi-Fi.
        RateLimiter::for('workspace-polling', fn (Request $request) => [
            Limit::perMinute(600)->by('poll-ip:'.$request->ip()),
            Limit::perMinute(60)->by('poll-client:'.hash('sha256', $request->bearerToken() ?? $request->ip())),
        ]);
        RateLimiter::for('order-tracking', fn (Request $request) => [
            Limit::perMinute(600)->by('tracking-ip:'.$request->ip()),
            Limit::perMinute(60)->by('tracking-order:'.hash('sha256', (string) $request->header('X-Table-Session'))
                .'|'.$request->route('order')),
        ]);
    }

    public function register(): void
    {
        $this->app->singleton(AppCheck::class, fn () => (new Factory)
            ->withProjectId(config('dineflow.firebase_project'))->createAppCheck());
        $this->app->singleton(Messaging::class, fn () => (new Factory)
            ->withProjectId(config('dineflow.firebase_project'))->createMessaging());
        $this->app->singleton(Auth::class, function (): Auth {
            $projectId = config('dineflow.firebase_project');
            abort_unless(is_string($projectId) && $projectId !== '', 503, 'Firebase identity is not configured.');

            try {
                return (new Factory)->withProjectId($projectId)->createAuth();
            } catch (Throwable) {
                abort(503, 'Firebase identity is unavailable.');
            }
        });
    }
}
