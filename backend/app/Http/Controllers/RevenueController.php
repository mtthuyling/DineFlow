<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RevenueController extends Controller
{
    public function __invoke(Request $request, string $branch): JsonResponse
    {
        RestaurantAccess::Revenue->authorize($request->attributes->get('dineflow_account'), $branch);
        $dates = $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
        ]);
        $from = CarbonImmutable::parse($dates['from'], 'Asia/Ho_Chi_Minh')->utc();
        $until = CarbonImmutable::parse($dates['to'], 'Asia/Ho_Chi_Minh')->addDay()->utc();
        $paid = DB::table('orders')->where('branch_id', $branch)->where('status', 'paid')
            ->where('paid_at', '>=', $from)->where('paid_at', '<', $until)
            ->selectRaw('COUNT(*) as orders_paid, COALESCE(SUM(total), 0) as cash_revenue')->first();

        return response()->json(['data' => [
            'branch_id' => $branch,
            'currency' => 'VND',
            'from' => $dates['from'],
            'to' => $dates['to'],
            'orders_paid' => (int) $paid->orders_paid,
            'cash_revenue' => (int) $paid->cash_revenue,
        ]])->header('Cache-Control', 'no-store');
    }
}
