<?php

namespace App\Orders;

use App\Http\Controllers\CatalogController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class TableOrder
{
    public static function itemRules(): array
    {
        return [
            'branch_id' => ['required', 'string', 'max:50'],
            'items' => ['required', 'array', 'list', 'min:1', 'max:30'],
            'items.*' => ['required', 'array:menu_item_id,quantity,size_id,topping_ids,removed_ingredient_ids,note'],
            'items.*.menu_item_id' => ['required', 'string', 'max:50'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:20'],
            'items.*.size_id' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'items.*.topping_ids' => ['sometimes', 'array', 'list', 'max:20'],
            'items.*.topping_ids.*' => ['integer', 'min:1'],
            'items.*.removed_ingredient_ids' => ['sometimes', 'array', 'list', 'max:20'],
            'items.*.removed_ingredient_ids.*' => ['integer', 'min:1'],
            'items.*.note' => ['sometimes', 'nullable', 'string', 'max:300'],
        ];
    }

    public function quote(?string $code, array $input): array
    {
        $session = $this->session($code, $input['branch_id']);

        return $this->pricedItems($session, $this->canonicalItems($input['items']));
    }

    public function place(?string $code, string $key, array $input, ?int $userId = null): array
    {
        $items = $this->canonicalItems($input['items']);
        // Giữ fingerprint của các đơn không có tùy chọn đã lưu trước migration.
        $plain = count(array_filter($items, fn (array $item) => count($item) === 2)) === count($items);
        $fingerprint = $this->digest([$plain ? array_column($items, 'quantity', 'menu_item_id') : $items, $input['quote_version']]);

        return DB::transaction(function () use ($code, $key, $input, $items, $fingerprint, $userId): array {
            app(LiveOrderQueue::class)->lockBranch($input['branch_id']);
            // Khóa cùng hàng bàn với thao tác đóng phiên. Một phiên chỉ xử lý một lệnh ghi tại một thời điểm.
            $session = $this->session($code, $input['branch_id'], lock: true);
            $existing = DB::table('orders')->where('table_session_id', $session->id)
                ->where('idempotency_key', $key)->lockForUpdate()->first();
            if ($existing !== null) {
                abort_unless(hash_equals($existing->request_hash, $fingerprint), 409, 'Idempotency key is already used.');

                return [self::receipt($existing, lock: true), false];
            }

            // Kiểm tra lại giá đang phục vụ trong transaction. Bắt khách duyệt lại nếu giá thay đổi.
            abort_if($session->payment_lock_id !== null, 409, 'Table invoice is locked.');
            $quote = $this->pricedItems($session, $items, lock: true);
            abort_unless(hash_equals($quote['quote_version'], $input['quote_version']), 409, 'Order quote changed.');
            $id = (string) Str::ulid();
            DB::table('orders')->insert([
                'id' => $id, 'placed_by' => $userId, 'table_session_id' => $session->id,
                'branch_id' => $session->branch_id, 'table_name' => $session->table_name,
                'total' => $quote['total'], 'idempotency_key' => $key, 'request_hash' => $fingerprint,
                'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('order_items')->insert(array_map(
                function (array $line) use ($id): array {
                    $line['options'] = isset($line['options']) ? json_encode($line['options'], JSON_THROW_ON_ERROR) : null;

                    return $line + ['order_id' => $id];
                },
                $quote['items'],
            ));

            return [self::receipt(DB::table('orders')->where('id', $id)->first(), lock: true), true];
        }, 5);
    }

    public function show(?string $code, string $branch, string $id): array
    {
        $session = $this->session($code, $branch, readOnly: true);
        $order = DB::table('orders')->where('table_session_id', $session->id)->where('branch_id', $branch)->where('id', $id)->first();
        abort_if($order === null, 404);
        $activeSession = $session->closed_at === null && $session->expires_at > now()->toDateTimeString()
            && $session->table_active && $session->branch_status === 'open';
        $ongoingQueue = $order->queue_number !== null
            && in_array($order->status, ['received', 'preparing', 'item_completed', 'serving'], true);
        // Đơn đã vào hàng đợi tiếp tục được theo dõi khi phiên bàn hết hạn trước giờ hẹn.
        abort_unless($activeSession || $ongoingQueue, 401, 'A valid table session is required.');

        return self::receipt($order);
    }

    public function table(?string $code, string $branch): array
    {
        $session = $this->session($code, $branch);

        return ['branch_id' => $session->branch_id, 'table_name' => $session->table_name, 'expires_at' => $session->expires_at];
    }

    private function session(?string $code, string $branch, bool $lock = false, bool $readOnly = false): object
    {
        abort_unless(is_string($code), 401, 'A valid table session is required.');
        $legacy = preg_match('/\A[a-f0-9]{48}\z/', $code) === 1;
        $column = $legacy ? 'token_hash' : 'id';
        $value = $legacy ? hash('sha256', $code) : TableQr::sessionId($code, $branch);
        abort_if($value === null, 401, 'A valid table session is required.');

        if ($lock) {
            $tableId = DB::table('table_sessions')->where($column, $value)->value('table_id');
            abort_if($tableId === null, 401, 'A valid table session is required.');
            DB::table('dining_tables')->where('id', $tableId)->lockForUpdate()->first();
        }

        $query = DB::table('table_sessions as session')
            ->join('dining_tables as dining', 'dining.id', '=', 'session.table_id')
            ->join('branches as branch', 'branch.id', '=', 'dining.branch_id')
            ->where('session.'.$column, $value)
            ->select('session.id', 'session.payment_lock_id', 'session.expires_at', 'session.closed_at', 'dining.branch_id',
                'dining.name as table_name', 'dining.active as table_active', 'branch.status as branch_status');
        if (! $readOnly) {
            $query->whereNull('session.closed_at')->where('session.expires_at', '>', now())
                ->where('dining.active', true)->where('branch.status', 'open');
        }
        $session = ($lock ? $query->lockForUpdate() : $query)->first();
        abort_if($session === null || $session->branch_id !== $branch, 401, 'A valid table session is required.');

        return $session;
    }

    private function pricedItems(object $session, array $items, bool $lock = false): array
    {
        $ids = array_values(array_unique(array_column($items, 'menu_item_id')));
        $query = CatalogController::availableMenu($session->branch_id)->whereIn('item.id', $ids);
        $availableItems = ($lock ? $query->lockForUpdate() : $query)->get()->keyBy('id');
        $lines = [];
        foreach ($items as $item) {
            $id = $item['menu_item_id'];
            $quantity = $item['quantity'];
            $available = $availableItems->get($id);
            if ($available === null) {
                throw ValidationException::withMessages(['items' => 'A dish is unavailable for this table.']);
            }
            $price = (int) $available->price;
            $options = $this->options($item, $lock);
            $price += ($options['size']['price'] ?? 0) + array_sum(array_column($options['toppings'] ?? [], 'price'));
            $line = [
                'menu_item_id' => $available->id, 'name' => $available->name,
                'quantity' => $quantity, 'unit_price' => $price, 'total' => $quantity * $price,
            ];
            $lines[] = $options === [] ? $line : $line + ['options' => $options];
        }

        return [
            'branch_id' => $session->branch_id, 'table_name' => $session->table_name,
            'currency' => 'VND', 'items' => $lines, 'total' => array_sum(array_column($lines, 'total')),
            'quote_version' => $this->digest([$session->id, $session->table_name, $lines]),
        ];
    }

    private function canonicalItems(array $items): array
    {
        $normalized = [];
        foreach ($items as $item) {
            $line = [];
            foreach (['topping_ids', 'removed_ingredient_ids'] as $field) {
                $ids = array_map(intval(...), $item[$field] ?? []);
                sort($ids, SORT_NUMERIC);
                if ($ids !== []) {
                    $line[$field] = $ids;
                }
            }
            if (isset($item['size_id'])) {
                $line['size_id'] = (int) $item['size_id'];
            }
            if (($item['note'] ?? '') !== '') {
                $line['note'] = $item['note'];
            }
            $key = json_encode([$item['menu_item_id'], $line], JSON_THROW_ON_ERROR);
            if (isset($normalized[$key])) {
                throw ValidationException::withMessages(['items' => 'Combine identical dish selections into one line.']);
            }
            $normalized[$key] = $line + [
                'menu_item_id' => $item['menu_item_id'],
                'quantity' => (int) $item['quantity'],
            ];
        }
        uasort($normalized, function (array $left, array $right): int {
            return strcmp($left['menu_item_id'], $right['menu_item_id'])
                ?: strcmp(json_encode($left, JSON_THROW_ON_ERROR), json_encode($right, JSON_THROW_ON_ERROR));
        });

        return array_values($normalized);
    }

    private function options(array $item, bool $lock): array
    {
        $options = [];
        if (isset($item['size_id'])) {
            $options['size'] = $this->selectedOptions($item['menu_item_id'], 'sizes', [$item['size_id']], $lock)[0];
        }
        foreach (['topping_ids' => 'toppings', 'removed_ingredient_ids' => 'ingredients'] as $field => $type) {
            if (isset($item[$field])) {
                $key = $type === 'ingredients' ? 'removed_ingredients' : $type;
                $options[$key] = $this->selectedOptions($item['menu_item_id'], $type, $item[$field], $lock);
            }
        }
        if (isset($item['note'])) {
            $options['note'] = $item['note'];
        }

        return $options;
    }

    private function selectedOptions(string $item, string $type, array $ids, bool $lock): array
    {
        $columns = $type === 'ingredients' ? ['id', 'name'] : ['id', 'name', 'price'];
        $query = DB::table('menu_item_'.$type)->where('menu_item_id', $item)->where('active', true)->whereIn('id', $ids)->orderBy('id');
        $rows = ($lock ? $query->lockForUpdate() : $query)->get($columns);
        if ($rows->count() !== count($ids)) {
            throw ValidationException::withMessages(['items' => 'A dish option is invalid or repeated.']);
        }

        return $rows->map(fn (object $row) => (array) $row)->all();
    }

    private function digest(array $value): string
    {
        return hash('sha256', json_encode($value, JSON_THROW_ON_ERROR));
    }

    public static function receipt(object $order, bool $lock = false): array
    {
        $query = DB::table('order_items')->where('order_id', $order->id)->orderBy('id');
        // Khi tạo lại request, đọc bản ghi vừa commit của transaction đã khóa bàn trước đó.
        $lines = ($lock ? $query->lockForUpdate() : $query)
            ->get(['id', 'menu_item_id', 'name', 'quantity', 'unit_price', 'total', 'status', 'options']);

        return [
            'id' => $order->id, 'branch_id' => $order->branch_id, 'table_name' => $order->table_name,
            'status' => $order->status, 'currency' => $order->currency, 'total' => (int) $order->total,
            'queue' => app(LiveOrderQueue::class)->snapshot($order),
            'items' => $lines->map(fn (object $line) => [
                'id' => $line->id, 'status' => $line->status,
                'menu_item_id' => $line->menu_item_id, 'name' => $line->name,
                'quantity' => (int) $line->quantity, 'unit_price' => (int) $line->unit_price,
                'total' => (int) $line->total,
                'options' => $line->options === null ? null : json_decode($line->options, true, flags: JSON_THROW_ON_ERROR),
            ])->all(),
        ];
    }

    public static function kitchenOptions(?string $json): ?array
    {
        if ($json === null) {
            return null;
        }
        $options = json_decode($json, true, flags: JSON_THROW_ON_ERROR);
        if (isset($options['size'])) {
            unset($options['size']['price']);
        }
        foreach ($options['toppings'] ?? [] as $index => $topping) {
            unset($options['toppings'][$index]['price']);
        }

        return $options;
    }
}
