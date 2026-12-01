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

        $transactions = DB::table('payment_transactions as tx')->join('payments as p', 'p.id', '=', 'tx.payment_id')
            ->where('p.branch_id', $branch)->where('tx.created_at', '<', $until);
        $periodTransactions = (clone $transactions)->where('tx.created_at', '>=', $from);
        $bank = (int) (clone $periodTransactions)->where('tx.kind', 'receipt')->where('p.method', 'bank')->sum('tx.amount');
        $refunds = (int) (clone $periodTransactions)->where('tx.kind', 'refund')->sum('tx.amount');
        $rangeOrders = DB::table('orders')->where('branch_id', $branch)->where('created_at', '>=', $from)->where('created_at', '<', $until);
        $best = DB::table('order_items as i')->joinSub((clone $rangeOrders)->where('status', '!=', 'cancelled')->select('id'), 'o', 'o.id', '=', 'i.order_id')
            ->groupBy('i.menu_item_id', 'i.name')->select('i.name')->selectRaw('SUM(i.quantity) as quantity')->orderByDesc('quantity')->limit(5)->get();
        $trendFrom = $request->boolean('weekly_trend') ? $until->subDays(7) : $until->subDays(7)->max($from);
        $dayExpression = static fn (string $column) => DB::connection()->getDriverName() === 'sqlite'
            ? "DATE($column, '+7 hours')" : "DATE(DATE_ADD($column, INTERVAL 7 HOUR))";
        $dailyPaid = DB::table('orders')->where('branch_id', $branch)->where('status', 'paid')
            ->where('paid_at', '>=', $trendFrom)->where('paid_at', '<', $until)
            ->selectRaw($dayExpression('paid_at').' AS business_day, SUM(total) AS amount')
            ->groupBy('business_day')->pluck('amount', 'business_day');
        $dailyRefunds = (clone $transactions)->where('tx.kind', 'refund')->where('tx.created_at', '>=', $trendFrom)
            ->selectRaw($dayExpression('tx.created_at').' AS business_day, SUM(tx.amount) AS amount')
            ->groupBy('business_day')->pluck('amount', 'business_day');
        $trend = [];
        for ($day = $trendFrom; $day < $until; $day = $day->addDay()) {
            $label = $day->setTimezone('Asia/Ho_Chi_Minh')->toDateString();
            $trend[] = ['date' => $label, 'net' => (int) $dailyPaid->get($label, 0) - (int) $dailyRefunds->get($label, 0)];
        }

        return response()->json(['data' => [
            'branch_id' => $branch, 'branch_status' => DB::table('branches')->where('id', $branch)->value('status'),
            'currency' => 'VND',
            'from' => $dates['from'],
            'to' => $dates['to'],
            'orders_paid' => (int) $paid->orders_paid,
            'cash_revenue' => (int) $paid->cash_revenue - $bank,
            'bank_revenue' => $bank, 'refunds' => $refunds, 'net_revenue' => (int) $paid->cash_revenue - $refunds,
            'order_count' => $rangeOrders->count(), 'pending_invoices' => DB::table('payments')->where('branch_id', $branch)->where('status', 'pending')->count(),
            'top_items' => $best, 'daily_net' => $trend,
        ]])->header('Cache-Control', 'no-store');
    }
}
