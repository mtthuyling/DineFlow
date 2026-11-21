<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use App\Orders\LiveOrderQueue;
use App\Orders\TableOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

class LiveQueueController extends Controller
{
    public function index(Request $request, string $branch): JsonResponse
    {
        RestaurantAccess::OrderReceive->authorize($request->attributes->get('dineflow_account'), $branch);
        $filters = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $page = app(LiveOrderQueue::class)->waiting($branch)->paginate(30, page: $filters['page'] ?? 1);
        $page->through(TableOrder::receipt(...));

        return response()->json(['data' => $page->items(), 'meta' => ['last_page' => $page->lastPage()]])
            ->header('Cache-Control', 'no-store');
    }

    public function subscribe(Request $request, string $order, TableOrder $orders): JsonResponse
    {
        $fields = $request->validate([
            'branch_id' => ['required', 'string', 'max:50'],
            'token' => ['required', 'string', 'min:20', 'max:4096'],
        ]);
        // Khách chỉ đăng ký theo dõi đơn thuộc phiên bàn có quyền truy cập.
        $orders->show($request->attributes->get('order_session_code'), $fields['branch_id'], $order);
        DB::table('order_push_subscriptions')->upsert([[
            'order_id' => $order, 'token_hash' => hash('sha256', $fields['token']),
            'token' => Crypt::encryptString($fields['token']), 'created_at' => now(), 'updated_at' => now(),
        ]], ['order_id', 'token_hash'], ['token', 'updated_at']);

        return response()->json(['data' => ['subscribed' => true]])->header('Cache-Control', 'no-store');
    }
}
