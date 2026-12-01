<?php

use App\Http\Controllers\AdminCatalogController;
use App\Http\Controllers\AdminPersonnelController;
use App\Http\Controllers\BranchOrderController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\CustomerOrderHistoryController;
use App\Http\Controllers\CustomerSessionController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DiningTableController;
use App\Http\Controllers\LiveQueueController;
use App\Http\Controllers\MenuAvailabilityController;
use App\Http\Controllers\OrderQuoteController;
use App\Http\Controllers\PersonnelAccessController;
use App\Http\Controllers\PushDeviceController;
use App\Http\Controllers\RegistrationController;
use App\Http\Controllers\RestaurantProfileController;
use App\Http\Controllers\RevenueController;
use App\Http\Controllers\SessionPaymentController;
use App\Http\Middleware\RequireRestaurantHost;
use App\Http\Middleware\ResolveFirebaseAccount;
use App\Http\Middleware\ResolveTableParticipant;
use App\Http\Middleware\ValidateJsonBody;
use App\Http\Middleware\VerifyAppAttestation;
use App\Http\Middleware\VerifyFirebaseIdentity;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware([RequireRestaurantHost::class, 'throttle:60,1', ValidateJsonBody::class, VerifyAppAttestation::class])->group(function (): void {
    Route::middleware(VerifyFirebaseIdentity::class)->group(function (): void {
        Route::get('/customer/orders', [CustomerOrderHistoryController::class, 'index']);
        Route::get('/customer/orders/{order}', [CustomerOrderHistoryController::class, 'show'])->whereUlid('order');
        Route::get('/auth/registration', [RegistrationController::class, 'show']);
        Route::post('/auth/register', [RegistrationController::class, 'store'])->middleware('throttle:10,1');
    });
    Route::post('/devices', [PushDeviceController::class, 'store'])->middleware(ResolveFirebaseAccount::class);
    Route::post('/devices/unregister', [PushDeviceController::class, 'destroy'])->middleware(ResolveFirebaseAccount::class);
    Route::get('/restaurant', [RestaurantProfileController::class, 'show']);
    Route::get('/branches', [CatalogController::class, 'branches']);
    Route::get('/menu-photos/{dish}', function (string $dish) {
        $file = public_path("menu-media/$dish.jpg");
        abort_unless(is_file($file), 404);

        return response()->file($file, ['Cache-Control' => 'public, max-age=86400']);
    })->where('dish', 'demo-[a-z0-9-]+')->withoutMiddleware('throttle:60,1');
    Route::get('/menu-items', [CatalogController::class, 'menu']);
    Route::get('/menu-items/{item}', [CatalogController::class, 'item']);
    Route::get('/menu-categories', [CatalogController::class, 'categories']);
    Route::post('/customer/join', [CustomerSessionController::class, 'join'])->middleware(VerifyFirebaseIdentity::class);
    Route::middleware([VerifyFirebaseIdentity::class, ResolveTableParticipant::class])->group(function (): void {
        Route::get('/customer/session', [CustomerSessionController::class, 'show'])
            ->withoutMiddleware('throttle:60,1')->middleware('throttle:workspace-polling');
        Route::post('/customer/support', [CustomerSessionController::class, 'support']);
        Route::post('/customer/payments', [SessionPaymentController::class, 'request']);
        Route::post('/customer/payments/{payment}/cancel', [SessionPaymentController::class, 'cancelGuest'])->whereUlid('payment');
        Route::post('/order-quotes', OrderQuoteController::class)->middleware('throttle:20,1,order-quotes');
        Route::get('/table-session', [OrderQuoteController::class, 'table']);
        Route::post('/orders', [OrderQuoteController::class, 'store'])->middleware('throttle:20,1,table-orders');
        Route::get('/orders/{order}', [OrderQuoteController::class, 'show'])->whereUlid('order')
            ->withoutMiddleware('throttle:60,1')->middleware('throttle:order-tracking');
        Route::post('/orders/{order}/push', [LiveQueueController::class, 'subscribe'])->whereUlid('order');
    });
    Route::middleware(ResolveFirebaseAccount::class)->prefix('branches/{branch}')->group(function (): void {
        Route::get('/service-desk', [CustomerSessionController::class, 'desk'])
            ->withoutMiddleware('throttle:60,1')->middleware('throttle:workspace-polling');
        Route::patch('/participants/{participant}', [CustomerSessionController::class, 'approve'])->whereNumber('participant');
        Route::post('/support/{support}/resolve', [CustomerSessionController::class, 'resolveSupport'])->whereNumber('support');
        Route::post('/payments/{payment}/confirm', [SessionPaymentController::class, 'confirm'])->whereUlid('payment');
        Route::post('/payments/{payment}/cancel', [SessionPaymentController::class, 'cancel'])->whereUlid('payment');
        Route::post('/payments/{payment}/refund', [SessionPaymentController::class, 'refund'])->whereUlid('payment');
    });
    Route::get('/branches/{branch}/queue', [LiveQueueController::class, 'index'])->middleware(ResolveFirebaseAccount::class)
        ->withoutMiddleware('throttle:60,1')->middleware('throttle:workspace-polling');
    Route::get('/auth/me', function (Request $request) {
        return response()->json(['data' => $request->attributes->get('dineflow_account')])
            ->header('Cache-Control', 'no-store');
    })->middleware(ResolveFirebaseAccount::class)->name('dineflow.auth.me');
    Route::middleware(ResolveFirebaseAccount::class)->prefix('branches/{branch}/orders')->group(function (): void {
        Route::get('/', [BranchOrderController::class, 'index'])
            ->withoutMiddleware('throttle:60,1')->middleware('throttle:workspace-polling');
        Route::get('/awaiting-payment', [BranchOrderController::class, 'payments']);
        Route::post('/{order}/receive', [BranchOrderController::class, 'receive'])->whereUlid('order');
        Route::post('/{order}/dispatch', [BranchOrderController::class, 'dispatch'])->whereUlid('order');
        Route::post('/{order}/serve', [BranchOrderController::class, 'serve'])->whereUlid('order');
        Route::post('/{order}/cancel', [BranchOrderController::class, 'cancel'])->whereUlid('order');
        Route::post('/{order}/payment', [BranchOrderController::class, 'pay'])->whereUlid('order');
    });
    Route::middleware(ResolveFirebaseAccount::class)->prefix('branches/{branch}/kitchen')->group(function (): void {
        Route::get('/availability', [MenuAvailabilityController::class, 'index']);
        Route::patch('/availability/{item}', [MenuAvailabilityController::class, 'update']);
        Route::get('/orders', [BranchOrderController::class, 'kitchen'])
            ->withoutMiddleware('throttle:60,1')->middleware('throttle:workspace-polling');
        Route::patch('/orders/{order}/items/{item}', [BranchOrderController::class, 'updateItem'])
            ->whereUlid('order')->whereNumber('item');
    });
    Route::middleware(ResolveFirebaseAccount::class)->prefix('branches/{branch}/tables')->group(function (): void {
        Route::get('/', [DiningTableController::class, 'index'])
            ->withoutMiddleware('throttle:60,1')->middleware('throttle:workspace-polling');
        Route::post('/', [DiningTableController::class, 'store']);
        Route::patch('/{table}', [DiningTableController::class, 'update'])->whereUlid('table');
        Route::post('/{table}/qr', [DiningTableController::class, 'tableQr'])->whereUlid('table');
        Route::post('/{table}/sessions', [DiningTableController::class, 'open'])->whereUlid('table');
        Route::post('/{table}/sessions/{session}/qr', [DiningTableController::class, 'qr'])->whereUlid(['table', 'session']);
        Route::post('/{table}/sessions/{session}/close', [DiningTableController::class, 'close'])->whereUlid(['table', 'session']);
    });
    Route::middleware(ResolveFirebaseAccount::class)->prefix('admin')->group(function (): void {
        Route::get('/personnel', [PersonnelAccessController::class, 'index']);
        Route::get('/branches/{branch}/dashboard', DashboardController::class);
        Route::get('/personnel/{user}/access', [PersonnelAccessController::class, 'show'])->whereNumber('user');
        Route::put('/personnel/{user}/access', [PersonnelAccessController::class, 'update'])->whereNumber('user');
        Route::get('/personnel/{user}/audit', [PersonnelAccessController::class, 'audit'])->whereNumber('user');
        Route::put('/restaurant', [RestaurantProfileController::class, 'update']);
        Route::get('/registrations', [RegistrationController::class, 'index']);
        Route::patch('/registrations/{application}', [RegistrationController::class, 'review'])->whereNumber('application');
        $resources = ['branches', 'categories', 'menu-items'];
        Route::get('/{resource}', [AdminCatalogController::class, 'index'])->whereIn('resource', $resources);
        Route::post('/{resource}', [AdminCatalogController::class, 'save'])->whereIn('resource', $resources);
        Route::get('/{resource}/{id}', [AdminCatalogController::class, 'show'])->whereIn('resource', $resources);
        Route::patch('/{resource}/{id}', [AdminCatalogController::class, 'save'])->whereIn('resource', $resources);
        Route::post('/menu-items/{item}/options/{type}', [AdminCatalogController::class, 'saveOption'])
            ->whereIn('type', ['sizes', 'toppings', 'ingredients']);
        Route::patch('/menu-items/{item}/options/{type}/{option}', [AdminCatalogController::class, 'saveOption'])
            ->whereIn('type', ['sizes', 'toppings', 'ingredients'])->whereNumber('option');
        Route::get('/branches/{branch}/menu-items', [AdminCatalogController::class, 'branchMenuIndex']);
        Route::put('/branches/{branch}/menu-items/{item}', [AdminCatalogController::class, 'branchMenu']);
        Route::get('/branches/{branch}/staff', [AdminPersonnelController::class, 'index']);
        Route::post('/branches/{branch}/staff', [AdminPersonnelController::class, 'store']);
        Route::patch('/staff/{user}', [AdminPersonnelController::class, 'update'])->whereNumber('user');
        Route::get('/branches/{branch}/staff/{user}/workspaces', [AdminPersonnelController::class, 'workspaces'])->whereNumber('user');
        Route::put('/branches/{branch}/staff/{user}/workspaces', [AdminPersonnelController::class, 'updateWorkspaces'])->whereNumber('user');
        Route::get('/branches/{branch}/orders', [BranchOrderController::class, 'review']);
        Route::get('/branches/{branch}/reports/revenue', RevenueController::class);
    });
});
