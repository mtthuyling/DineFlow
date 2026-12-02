<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use App\Orders\LiveOrderQueue;
use App\Orders\TableOrder;
use Carbon\CarbonImmutable;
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
        $filters = $request->validate(['table_id' => ['sometimes', 'ulid'], 'status' => ['sometimes', Rule::in([
            'all', 'pending_confirm', 'received', 'preparing', 'item_completed', 'serving', 'served', 'paid', 'cancelled',
        ])]]);
        $status = $filters['status'] ?? 'pending_confirm';
        if ($status !== 'all') {
            $orders->where('status', $status);
        }
        if (isset($filters['table_id'])) {
            $table = $filters['table_id'];
            abort_unless(DB::table('dining_tables')->where('branch_id', $branch)->where('id', $table)->exists(), 404);
            $orders->whereIn('table_session_id', DB::table('table_sessions')->select('id')->where('table_id', $table)
                ->whereNull('closed_at')->where('expires_at', '>', now()));
        }

        return $this->page($request, $orders, TableOrder::receipt(...));
    }

    public function payments(Request $request, string $branch): JsonResponse
    {
        $orders = $this->orders($request, $branch, RestaurantAccess::Payment)->where('status', 'served');

        return $this->page($request, $orders, TableOrder::receipt(...));
    }

    public function receive(Request $request, string $branch, string $order): JsonResponse
    {
        $fields = $request->validate(['scheduled_for' => ['sometimes', 'nullable', 'date']]);
        $extra = [];
        if (isset($fields['scheduled_for'])) {
            $extra['queue_available_at'] = CarbonImmutable::parse($fields['scheduled_for'])->utc()->toDateTimeString();
        }

        return $this->transition($this->orders($request, $branch, RestaurantAccess::OrderReceive),
            $order, 'received', ['pending_confirm'], $extra);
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
        $from = $account['active_role'] === 'admin'
            ? ['pending_confirm', 'received', 'preparing', 'item_completed', 'serving']
            : ['pending_confirm', 'received'];

        return $this->transition($this->orders($request, $branch, $account['active_role'] === 'admin' ? RestaurantAccess::OrderReview : RestaurantAccess::OrderReceive), $order, 'cancelled', $from);
    }

    public function kitchen(Request $request, string $branch): JsonResponse
    {
        $orders = $this->orders($request, $branch, RestaurantAccess::Kitchen);
        $orders->where(fn ($query) => $query->whereNull('queue_available_at')->orWhere('queue_available_at', '<=', now()));
        $filters = $request->validate(['status' => ['sometimes', Rule::in(['all', 'working', 'completed', 'received', 'preparing', 'ready', 'overdue'])]]);
        $orders->whereIn('status', match ($filters['status'] ?? 'all') {
            'received' => ['received'], 'preparing' => ['preparing'], 'ready' => ['item_completed'],
            'overdue', 'working' => ['received', 'preparing'],
            'completed' => ['item_completed', 'serving', 'served', 'paid'],
            'all' => ['received', 'preparing', 'item_completed'],
        });

        $minutes = max(1, (int) config('dineflow.kitchen_alert_minutes', 20));
        if (($filters['status'] ?? null) === 'overdue') {
            $orders->whereRaw('COALESCE(queue_available_at, queue_entered_at, created_at) <= ?', [now()->subMinutes($minutes)]);
        }

        return $this->page($request, $orders, function (object $order) use ($minutes): array {
            return [
                'id' => $order->id,
                'table_name' => $order->table_name,
                'status' => $order->status,
                'created_at' => $order->created_at,
                'wait_minutes' => max(0, (int) CarbonImmutable::parse($order->queue_available_at ?? $order->queue_entered_at ?? $order->created_at, 'UTC')->diffInMinutes(now())),
                'alert_after_minutes' => $minutes,
                'queue' => app(LiveOrderQueue::class)->snapshot($order),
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

        $orderStatus = DB::transaction(function () use ($orders, $order, $item, $status, $branch): string {
            $queue = app(LiveOrderQueue::class);
            $queue->lockBranch($branch);
            $parent = (clone $orders)->lockForUpdate()->first(['status', 'queue_available_at']);
            abort_if($parent === null, 404);
            abort_if($parent->queue_available_at !== null && CarbonImmutable::parse($parent->queue_available_at, 'UTC')->isFuture(),
                409, 'Scheduled order is not due yet.');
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
            $fields = ['status' => $next, 'updated_at' => now()];
            if ($next === 'item_completed') {
                $fields['queue_ready_at'] = now();
            }
            $orders->update($fields);
            $queue->sync($branch, $next === 'item_completed' ? $order : null);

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

        // Legacy cash collection applies only to sessions predating participant ordering.
        abort_if(DB::table('session_participants')->where('table_session_id', (clone $orders)->where('id', $order)->value('table_session_id'))->exists(),
            409, 'Confirm the table payment request.');

        return $this->transition($orders, $order, 'paid', ['served'], [
            'paid_by' => $request->attributes->get('dineflow_account')['id'],
            'paid_at' => now(),
        ]);
    }

    private function transition(Builder $orders, string $order, string $status, array $from, array $extra = []): JsonResponse
    {
        $orders->where('id', $order);
        $branch = (clone $orders)->value('branch_id');
        abort_if($branch === null, 404);
        DB::transaction(function () use ($orders, $order, $status, $from, $extra, $branch): void {
            $queue = app(LiveOrderQueue::class);
            $queue->lockBranch($branch);
            $row = (clone $orders)->lockForUpdate()->first();
            abort_if($row === null, 404);
            if ($status === 'received' && $row->queue_number !== null
                && in_array($row->status, ['preparing', 'item_completed', 'serving', 'served', 'paid'], true)) {
                // Nhận lại do mất phản hồi vẫn trả trạng thái hiện hành, giữ nguyên số đã cấp.
                return;
            }
            if ($row->status !== $status) {
                abort_if(DB::table('table_sessions')->where('id', $row->table_session_id)->whereNotNull('payment_lock_id')->exists(),
                    409, 'Table invoice is locked.');
                abort_unless(in_array($row->status, $from, true), 409, 'Invalid order transition.');
                if ($status === 'served') {
                    DB::table('order_items')->where('order_id', $order)->where('status', 'ready')->update(['status' => 'served']);
                }
                if ($status === 'received') {
                    $extra = $queue->assign($row, $extra['queue_available_at'] ?? null) + $extra;
                }
                $orders->update($extra + ['status' => $status, 'updated_at' => now()]);
                $queue->sync($branch);
            }
        }, 5);

        $current = (clone $orders)->first();

        return $this->data(['id' => $order, 'status' => $current->status,
            'queue' => app(LiveOrderQueue::class)->snapshot($current)]);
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
