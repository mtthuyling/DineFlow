<?php

namespace App\Http\Controllers;

use App\Auth\EmployeeRoles;
use App\Orders\TableOrder;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerOrderHistoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = EmployeeRoles::identityUser($request->attributes->get('firebase_identity'));
        $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $page = DB::table('orders')->where('placed_by', $user->id)
            ->orderByDesc('created_at')->orderByDesc('id')->paginate(20);
        $page->through(fn (object $order): array => [
            'id' => $order->id, 'branch_id' => $order->branch_id, 'table_name' => $order->table_name,
            'status' => $order->status, 'total' => (int) $order->total,
            'created_at' => CarbonImmutable::parse($order->created_at, 'UTC')->toIso8601String(),
        ]);

        return response()->json(['data' => $page->items(), 'meta' => ['last_page' => $page->lastPage()]])->header('Cache-Control', 'no-store');
    }

    public function show(Request $request, string $order): JsonResponse
    {
        $user = EmployeeRoles::identityUser($request->attributes->get('firebase_identity'));
        $row = DB::table('orders')->where('placed_by', $user->id)->where('id', $order)->first();
        abort_if($row === null, 404);

        return response()->json(['data' => TableOrder::receipt($row)])->header('Cache-Control', 'no-store');
    }
}
