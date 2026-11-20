<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Kreait\Firebase\Contract\Auth;
use Kreait\Firebase\Factory;
use Throwable;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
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
