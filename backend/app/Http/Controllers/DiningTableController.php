<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use App\Orders\TableQr;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DiningTableController extends Controller
{
    public function index(Request $request, string $branch): JsonResponse
    {
        $this->authorizeBranch($request, $branch, RestaurantAccess::TableRead);
        $filters = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $page = DB::table('dining_tables')
            ->where('branch_id', $branch)
            ->select('id', 'name', 'capacity', 'active')
            ->selectSub(DB::table('table_sessions')
                ->select('id')->whereColumn('table_id', 'dining_tables.id')
                ->whereNull('closed_at')->where('expires_at', '>', now())
                ->orderByDesc('opened_at')->limit(1), 'session_id')
            ->orderBy('name')->orderBy('id')
            ->paginate(30, page: $filters['page'] ?? 1);
        $sessions = $page->getCollection()->pluck('session_id')->filter()->all();
        $activity = DB::table('orders')->where('branch_id', $branch)->whereIn('table_session_id', $sessions)
            ->whereNotIn('status', ['cancelled', 'paid'])->groupBy('table_session_id')->select('table_session_id')
            ->selectRaw("SUM(total) AS balance, SUM(CASE WHEN status='served' THEN 1 ELSE 0 END) AS served_count,
                SUM(CASE WHEN status='pending_confirm' THEN 1 ELSE 0 END) AS new_count,
                SUM(CASE WHEN status IN ('item_completed','serving') THEN 1 ELSE 0 END) AS ready_count,
                SUM(CASE WHEN status IN ('received','preparing') THEN 1 ELSE 0 END) AS cooking_count")
            ->get()->keyBy('table_session_id');
        $items = DB::table('orders as o')->join('order_items as i', 'o.id', '=', 'i.order_id')->whereIn('o.table_session_id', $sessions)
            ->whereNotIn('o.status', ['cancelled', 'paid'])->groupBy('o.table_session_id')->select('o.table_session_id')->selectRaw('SUM(i.quantity) as qty')->pluck('qty', 'table_session_id');
        $support = DB::table('session_service_requests')->whereIn('table_session_id', $sessions)->where('status', 'pending')->pluck('table_session_id')->flip();
        $payments = DB::table('payments')->whereIn('table_session_id', $sessions)->where('status', 'pending')->pluck('method', 'table_session_id');
        $page->through(function ($row) use ($activity, $items, $support, $payments) {
            $key = $row->session_id ?? '';
            $data = $activity->get($key);

            return $this->tableData($row) + [
                'needs_payment' => $payments->has($key) || ($data->served_count ?? 0) > 0,
                'balance' => (int) ($data->balance ?? 0), 'item_count' => (int) $items->get($key, 0),
                'attention' => match (true) {
                    $payments->has($key) => 'payment', $support->has($key) => 'support',
                    ($data->ready_count ?? 0) > 0 => 'ready', ($data->new_count ?? 0) > 0 => 'new_order',
                    ($data->cooking_count ?? 0) > 0 => 'cooking', default => null,
                },
            ];
        });

        return response()->json(['data' => $page->items(), 'meta' => ['last_page' => $page->lastPage()]]);
    }

    public function tableQr(Request $request, string $branch, string $table): JsonResponse
    {
        $this->authorizeBranch($request, $branch, RestaurantAccess::TableRead);
        $row = $this->findTable($branch, $table);
        abort_unless($row->active, 409);

        return response()->json(['data' => ['code' => TableQr::forTable($row)]])->header('Cache-Control', 'no-store');
    }

    public function qr(Request $request, string $branch, string $table, string $session): JsonResponse
    {
        $this->authorizeBranch($request, $branch, RestaurantAccess::OrderReceive);
        $row = $this->findTable($branch, $table);
        $active = $this->activeSession($table);
        abort_unless($row->active && $active?->id === $session &&
            DB::table('branches')->where('id', $branch)->where('status', 'open')->exists(), 409, 'Table session is no longer active.');

        return response()->json(['data' => [
            'code' => TableQr::forTable($row), 'expires_at' => $active->expires_at,
        ]])->header('Cache-Control', 'no-store');
    }

    public function store(Request $request, string $branch): JsonResponse
    {
        $this->authorizeBranch($request, $branch, RestaurantAccess::TableConfigure);
        $data = $request->validate($this->tableRules());
        $id = (string) Str::ulid();
        try {
            DB::table('dining_tables')->insert($data + [
                'id' => $id, 'branch_id' => $branch, 'created_at' => now(), 'updated_at' => now(),
            ]);
        } catch (UniqueConstraintViolationException) {
            abort(409, 'Table name already exists in this branch.');
        }

        return response()->json(['data' => $this->tableData($this->findTable($branch, $id))], 201);
    }

    public function update(Request $request, string $branch, string $table): JsonResponse
    {
        $this->authorizeBranch($request, $branch, RestaurantAccess::TableConfigure);
        $data = $request->validate($this->tableRules());
        try {
            $updated = DB::transaction(function () use ($branch, $table, $data): array {
                $existing = $this->findTable($branch, $table, lock: true);
                $activeSession = $this->activeSession($table);
                abort_if(isset($data['active']) && ! $data['active'] && $activeSession !== null, 409,
                    'Close the active session before deactivating this table.');
                DB::table('dining_tables')->where('id', $existing->id)->update($data + ['updated_at' => now()]);

                return $this->tableData($this->findTable($branch, $table), $activeSession?->id);
            }, 3);
        } catch (UniqueConstraintViolationException) {
            abort(409, 'Table name already exists in this branch.');
        }

        return response()->json(['data' => $updated]);
    }

    public function open(Request $request, string $branch, string $table): JsonResponse
    {
        $account = $this->authorizeBranch($request, $branch, RestaurantAccess::TableService);
        $session = DB::transaction(function () use ($account, $branch, $table): array {
            // Khóa hàng bàn để hai nhân viên không thể đồng thời mở hai phiên cho cùng bàn.
            $row = $this->findTable($branch, $table, lock: true);
            abort_unless($row->active, 409, 'Table is inactive.');
            abort_unless(DB::table('branches')->where('id', $branch)->where('status', 'open')->exists(),
                409, 'Branch is not open.');
            abort_if($this->activeSession($table) !== null, 409, 'Table already has an active session.');
            $now = now();
            $unfinished = DB::table('table_sessions')->where('table_id', $table)->whereNull('closed_at')
                ->whereIn('id', DB::table('orders')->select('table_session_id')->whereNotIn('status', ['paid', 'cancelled']))
                ->lockForUpdate()->first();
            if ($unfinished !== null) {
                $expiry = $now->copy()->addHours(4);
                DB::table('table_sessions')->where('id', $unfinished->id)->update(['expires_at' => $expiry]);

                return ['id' => $unfinished->id, 'code' => TableQr::issue($unfinished->id, $branch), 'expires_at' => $expiry];
            }
            DB::table('table_sessions')->where('table_id', $table)->whereNull('closed_at')
                ->where('expires_at', '<=', $now)->update(['closed_at' => $now]);
            $id = (string) Str::ulid();
            $code = bin2hex(random_bytes(24));
            $expiry = $now->copy()->addHours(4);
            DB::table('table_sessions')->insert([
                'id' => $id, 'table_id' => $table, 'opened_by' => $account['id'],
                'token_hash' => hash('sha256', $code), 'opened_at' => $now, 'expires_at' => $expiry,
            ]);

            return ['id' => $id, 'code' => $code, 'expires_at' => $expiry->toIso8601String()];
        }, 3);

        return response()->json(['data' => $session], 201)->header('Cache-Control', 'no-store');
    }

    public function close(Request $request, string $branch, string $table, string $session): JsonResponse
    {
        $this->authorizeBranch($request, $branch, RestaurantAccess::TableService);
        DB::transaction(function () use ($branch, $table, $session): void {
            $this->findTable($branch, $table, lock: true);
            $query = DB::table('table_sessions')->where('id', $session)->where('table_id', $table);
            $row = (clone $query)->first(['closed_at']);
            abort_if($row === null, 404);
            if ($row->closed_at === null) {
                $unfinished = DB::table('orders')->where('table_session_id', $session)
                    ->whereNotIn('status', ['paid', 'cancelled'])->lockForUpdate()->first(['id']);
                abort_if($unfinished !== null, 409, 'Complete payment or cancel the active orders before closing this table session.');
            }
            $query->whereNull('closed_at')->update(['closed_at' => now()]);
        }, 3);

        return response()->json(['data' => ['id' => $session, 'closed' => true]]);
    }

    private function authorizeBranch(Request $request, string $branch, RestaurantAccess $access): array
    {
        $account = $request->attributes->get('dineflow_account');
        $access->authorize($account, $branch);

        return $account;
    }

    private function findTable(string $branch, string $table, bool $lock = false): object
    {
        $query = DB::table('dining_tables')->where('branch_id', $branch)->where('id', $table);
        if ($lock) {
            $query->lockForUpdate();
        }
        $row = $query->first();
        abort_if($row === null, 404);

        return $row;
    }

    private function activeSession(string $table): ?object
    {
        return DB::table('table_sessions')->where('table_id', $table)->whereNull('closed_at')
            ->where('expires_at', '>', now())->first();
    }

    private function tableRules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'capacity' => ['required', 'integer', 'min:1', 'max:50'],
            'active' => ['sometimes', 'boolean'],
        ];
    }

    private function tableData(object $row, ?string $session = null): array
    {
        return [
            'id' => $row->id, 'name' => $row->name, 'capacity' => (int) $row->capacity,
            'active' => (bool) $row->active, 'session_id' => $session ?? $row->session_id ?? null,
        ];
    }
}
