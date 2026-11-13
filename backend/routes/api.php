<?php

use App\Http\Controllers\CatalogController;
use App\Http\Middleware\ResolveFirebaseAccount;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:60,1')->group(function (): void {
    Route::get('/branches', [CatalogController::class, 'branches']);
    Route::get('/menu-items', [CatalogController::class, 'menu']);
    Route::get('/auth/me', function (Request $request) {
        return response()->json(['data' => $request->attributes->get('dineflow_account')])
            ->header('Cache-Control', 'no-store');
    })->middleware(ResolveFirebaseAccount::class);
});
