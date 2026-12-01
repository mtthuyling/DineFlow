<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function __invoke(Request $request, string $branch)
    {
        RestaurantAccess::Revenue->authorize($request->attributes->get('dineflow_account'), $branch);
        $today = CarbonImmutable::now('Asia/Ho_Chi_Minh')->toDateString();
        $request->merge(['from' => $today, 'to' => $today, 'weekly_trend' => true]);
        $revenue = app(RevenueController::class)($request, $branch)->getData(true)['data'];
        $tables = DB::table('dining_tables as t')->where('t.branch_id', $branch)->where('t.active', true);
        $serving = (clone $tables)->whereExists(fn ($q) => $q->selectRaw('1')->from('table_sessions as s')->whereColumn('s.table_id', 't.id')->whereNull('s.closed_at')->where('s.expires_at', '>', now()))->count();
        $statuses = DB::table('orders')->where('branch_id', $branch)->whereNotIn('status', ['paid', 'cancelled'])->selectRaw('status, COUNT(*) as count')->groupBy('status')->pluck('count', 'status');

        return response()->json(['data' => $revenue + [
            'tables_serving' => $serving, 'tables_available' => $tables->count() - $serving,
            'pending_orders' => (int) $statuses->get('pending_confirm', 0),
            'preparing_orders' => (int) $statuses->get('preparing', 0),
            'ready_orders' => (int) $statuses->get('item_completed', 0),
            'active_staff' => DB::table('users as u')->join('user_branches as b', 'b.user_id', '=', 'u.id')->where('b.branch_id', $branch)->where('u.status', 'active')->count(),
            'recent_orders' => DB::table('orders')->where('branch_id', $branch)->orderByDesc('created_at')->orderByDesc('id')->limit(8)->get(['id', 'table_name', 'status', 'total', 'created_at']),
        ]])->header('Cache-Control', 'no-store');
    }
}
