<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use App\Orders\TableOrder;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class BranchOrderController extends Controller
{
    public function index(Request $request, string $branch): JsonResponse
    {
        $orders = $this->orders($request, $branch, RestaurantAccess::OrderReceive);
        $filters = $request->validate(['status' => ['sometimes', Rule::in([
            'all', 'pending_confirm', 'received', 'preparing', 'item_completed', 'serving', 'served', 'paid', 'cancelled',
        ])]]);
        $status = $filters['status'] ?? 'pending_confirm';
        if ($status !== 'all') {
            $orders->where('status', $status);
        }

        return $this->page($request, $orders, TableOrder::receipt(...));
    }

    public function receive(Request $request, string $branch, string $order): JsonResponse
    {
        return $this->transition($this->orders($request, $branch, RestaurantAccess::OrderReceive),
            $order, 'received', ['pending_confirm']);
    }

    public function serve(Request $request, string $branch, string $order): JsonResponse
    {
        return $this->transition($this->orders($request, $branch, RestaurantAccess::OrderReceive),
            $order, 'served', ['item_completed', 'serving']);
    }

    public function dispatch(Request $request, string $branch, string $order): JsonResponse
    {
        return $this->transition($this->orders($request, $branch, RestaurantAccess::OrderReceive),
            $order, 'serving', ['item_completed']);
    }

    public function cancel(Request $request, string $branch, string $order): JsonResponse
    {
        $account = $request->attributes->get('dineflow_account');
        $from = $account['role'] === 'admin'
            ? ['pending_confirm', 'received', 'preparing', 'item_completed', 'serving']
            : ['pending_confirm', 'received'];

        return $this->transition($this->orders($request, $branch, RestaurantAccess::OrderReceive), $order, 'cancelled', $from);
    }

    public function kitchen(Request $request, string $branch): JsonResponse
    {
        $orders = $this->orders($request, $branch, RestaurantAccess::Kitchen);
        $filters = $request->validate(['status' => ['sometimes', Rule::in(['all', 'working', 'completed'])]]);
        $orders->whereIn('status', match ($filters['status'] ?? 'all') {
            'working' => ['received', 'preparing'],
            'completed' => ['item_completed', 'serving', 'served', 'paid'],
            'all' => ['received', 'preparing', 'item_completed'],
        });

        return $this->page($request, $orders, function (object $order): array {
            return [
                'id' => $order->id,
                'table_name' => $order->table_name,
                'status' => $order->status,
                'created_at' => $order->created_at,
                'items' => DB::table('order_items')->where('order_id', $order->id)->orderBy('id')
                    ->get(['id', 'name', 'quantity', 'status', 'options'])
                    ->map(function (object $item): object {
                        $item->options = TableOrder::kitchenOptions($item->options);

                        return $item;
                    })->all(),
            ];
        });
    }

    public function updateItem(Request $request, string $branch, string $order, string $item): JsonResponse
    {
        $orders = $this->orders($request, $branch, RestaurantAccess::Kitchen)->where('id', $order);
        $status = $request->validate(['status' => ['required', Rule::in(['preparing', 'ready'])]])['status'];

        $orderStatus = DB::transaction(function () use ($orders, $order, $item, $status): string {
            $parent = (clone $orders)->lockForUpdate()->first(['status']);
            abort_if($parent === null, 404);
            $items = DB::table('order_items')->where('order_id', $order);
            $target = (clone $items)->where('id', $item)->first(['status']);
            abort_if($target === null, 404);
            if ($target->status === $status) {
                return $parent->status;
            }

            $required = $status === 'preparing' ? 'pending' : 'preparing';
            abort_unless(in_array($parent->status, ['received', 'preparing'], true) && $target->status === $required,
                409, 'Invalid preparation transition.');
            (clone $items)->where('id', $item)->update(['status' => $status]);
            $next = $items->where('status', '!=', 'ready')->exists() ? 'preparing' : 'item_completed';
            $orders->update(['status' => $next, 'updated_at' => now()]);

            return $next;
        }, 5);

        return $this->data(['id' => (int) $item, 'status' => $status, 'order_status' => $orderStatus]);
    }

    public function review(Request $request, string $branch): JsonResponse
    {
        return $this->page($request, $this->orders($request, $branch, RestaurantAccess::OrderReview),
            TableOrder::receipt(...));
    }

    public function pay(Request $request, string $branch, string $order): JsonResponse
    {
        $orders = $this->orders($request, $branch, RestaurantAccess::Payment);
        $request->validate(['method' => ['required', Rule::in(['cash'])]]);

        return $this->transition($orders, $order, 'paid', ['served'], [
            'paid_by' => $request->attributes->get('dineflow_account')['id'],
            'paid_at' => now(),
        ]);
    }

    private function transition(Builder $orders, string $order, string $status, array $from, array $extra = []): JsonResponse
    {
        $orders->where('id', $order);
        DB::transaction(function () use ($orders, $order, $status, $from, $extra): void {
            $row = (clone $orders)->lockForUpdate()->first(['status']);
            abort_if($row === null, 404);
            if ($row->status !== $status) {
                abort_unless(in_array($row->status, $from, true), 409, 'Invalid order transition.');
                if ($status === 'served') {
                    DB::table('order_items')->where('order_id', $order)->where('status', 'ready')->update(['status' => 'served']);
                }
                $orders->update($extra + ['status' => $status, 'updated_at' => now()]);
            }
        }, 5);

        return $this->data(['id' => $order, 'status' => $status]);
    }

    private function orders(Request $request, string $branch, RestaurantAccess $access): Builder
    {
        $access->authorize($request->attributes->get('dineflow_account'), $branch);

        return DB::table('orders')->where('branch_id', $branch);
    }

    private function page(Request $request, Builder $query, callable $map): JsonResponse
    {
        $filters = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $page = $query->orderBy('created_at')->orderBy('id')->paginate(30, page: $filters['page'] ?? 1);
        $page->through($map);

        return $this->data($page->items(), $page);
    }

    private function data(array $data, ?LengthAwarePaginator $page = null): JsonResponse
    {
        $body = ['data' => $data];
        if ($page !== null) {
            $body['meta'] = ['last_page' => $page->lastPage()];
        }

        return response()->json($body)->header('Cache-Control', 'no-store');
    }
}
