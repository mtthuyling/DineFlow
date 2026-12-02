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

    private function firebaseFactory(string $projectId): Factory
    {
        $factory = (new Factory)->withProjectId($projectId);
        $raw = (string) (env('FIREBASE_CREDENTIALS_JSON') ?: env('FIREBASE_CREDENTIALS') ?: '');
        $trimmed = trim($raw);
        if ($trimmed !== '') {
            if (str_starts_with($trimmed, '{')) {
                $decoded = json_decode($trimmed, true);
                if (is_array($decoded)) {
                    return $factory->withServiceAccount($decoded);
                }
            } elseif (is_file($trimmed)) {
                return $factory->withServiceAccount($trimmed);
            }
        }

        return $factory;
    }

    public function register(): void
    {
        $this->app->singleton(AppCheck::class, fn () => $this->firebaseFactory((string) config('dineflow.firebase_project'))->createAppCheck());
        $this->app->singleton(Messaging::class, fn () => $this->firebaseFactory((string) config('dineflow.firebase_project'))->createMessaging());
        $this->app->singleton(Auth::class, function (): Auth {
            $projectId = config('dineflow.firebase_project');
            abort_unless(is_string($projectId) && $projectId !== '', 503, 'Firebase identity is not configured.');

            try {
                return $this->firebaseFactory($projectId)->createAuth();
            } catch (Throwable) {
                abort(503, 'Firebase identity is unavailable.');
            }
        });
    }
}
