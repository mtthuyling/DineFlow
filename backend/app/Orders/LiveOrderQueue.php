<?php

namespace App\Orders;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class LiveOrderQueue
{
    public const WAITING = ['received', 'preparing'];

    public function lockBranch(string $branch): void
    {
        if (DB::connection()->getDriverName() === 'sqlite') {
            // PHP 8.2/SQLite cần lấy write lock trước khi đọc để tránh nâng cấp read lock đồng thời.
            DB::table('branches')->where('id', $branch)->update(['id' => $branch]);
        }
        // Khóa chi nhánh trước đơn hàng ở mọi chuyển trạng thái trong hàng đợi.
        abort_unless(DB::table('branches')->where('id', $branch)->lockForUpdate()->first() !== null, 404);
    }

    public function assign(object $order, ?string $scheduledFor = null): array
    {
        if ($order->queue_number !== null) {
            return [];
        }
        $start = CarbonImmutable::now('UTC');
        if ($scheduledFor !== null && CarbonImmutable::parse($scheduledFor, 'UTC')->greaterThan($start)) {
            $start = CarbonImmutable::parse($scheduledFor, 'UTC');
        }
        $day = $start->setTimezone('Asia/Ho_Chi_Minh')->toDateString();
        DB::table('branch_queue_counters')->insertOrIgnore([
            'branch_id' => $order->branch_id, 'business_day' => $day, 'last_number' => 0,
        ]);
        $counter = DB::table('branch_queue_counters')->where('branch_id', $order->branch_id)->where('business_day', $day);
        $number = $counter->lockForUpdate()->first()->last_number + 1;
        $counter->update(['last_number' => $number]);

        return ['queue_day' => $day, 'queue_number' => $number, 'queue_entered_at' => now(),
            'queue_available_at' => $start->toDateTimeString()];
    }

    public function waiting(string $branch): Builder
    {
        return DB::table('orders')->where('branch_id', $branch)->whereIn('status', self::WAITING)
            ->where(fn ($query) => $query->whereNull('queue_available_at')->orWhere('queue_available_at', '<=', now()))
            ->orderByRaw('COALESCE(queue_available_at, queue_entered_at, created_at)')
            ->orderBy('queue_day')->orderBy('queue_number')->orderBy('id');
    }

    public function snapshot(object $order): array
    {
        $active = in_array($order->status, self::WAITING, true);
        $ahead = $active ? $this->waiting($order->branch_id)->pluck('id')->search($order->id, true) : null;
        if ($ahead === false) {
            $ahead = null;
        }
        $ready = in_array($order->status, ['item_completed', 'serving', 'served', 'paid'], true);
        $scheduled = $active && $order->queue_available_at !== null
            && CarbonImmutable::parse($order->queue_available_at, 'UTC')->isFuture();
        $estimate = $this->estimate($order, $ahead, $ready);

        return [
            'number' => $order->queue_number === null ? null : (int) $order->queue_number,
            'label' => $order->queue_number === null ? null : str_pad((string) $order->queue_number, 3, '0', STR_PAD_LEFT),
            'business_day' => $order->queue_day, 'timezone' => 'Asia/Ho_Chi_Minh',
            'scheduled_for' => $order->queue_available_at === null ? null
                : CarbonImmutable::parse($order->queue_available_at, 'UTC')->toIso8601String(),
            'orders_ahead' => $ahead, 'estimated_wait_minutes' => $estimate['minutes'],
            'estimate_samples' => $estimate['samples'], 'estimate_basis' => $estimate['basis'],
            'near_turn' => $active && $ahead !== null && $ahead <= 2,
            'is_scheduled' => $scheduled,
            'ready' => in_array($order->status, ['item_completed', 'serving'], true),
            'updated_at' => CarbonImmutable::now('UTC')->toIso8601String(),
        ];
    }

    private function estimate(object $order, ?int $ahead, bool $ready): array
    {
        if ($ready || $order->status === 'cancelled') {
            return ['minutes' => 0, 'samples' => 0, 'basis' => 'finished'];
        }
        if ($ahead === null || $order->queue_entered_at === null) {
            return ['minutes' => null, 'samples' => 0, 'basis' => 'awaiting_acceptance_or_legacy'];
        }
        $samples = DB::table('orders')->where('branch_id', $order->branch_id)
            ->whereNotNull('queue_entered_at')->whereNotNull('queue_ready_at')->where('status', '!=', 'cancelled')
            ->where('queue_ready_at', '>=', now()->subDays(7))->orderByDesc('queue_ready_at')
            ->limit(50)->get(['queue_entered_at', 'queue_available_at', 'queue_ready_at']);
        $history = [];
        foreach ($samples as $sample) {
            $end = CarbonImmutable::parse($sample->queue_ready_at, 'UTC')->getTimestamp();
            $duration = $end - CarbonImmutable::parse($sample->queue_available_at ?? $sample->queue_entered_at, 'UTC')->getTimestamp();
            $history[] = ['duration' => $duration, 'completed' => $end];
        }
        $elapsed = max(0, CarbonImmutable::now('UTC')->getTimestamp()
            - CarbonImmutable::parse($order->queue_available_at ?? $order->queue_entered_at, 'UTC')->getTimestamp());

        return PreparationEstimate::calculate($history, $ahead, $elapsed);
    }

    public function sync(string $branch, ?string $readyOrder = null): void
    {
        $events = [];
        if ($readyOrder !== null) {
            $events[] = ['order_id' => $readyOrder, 'type' => 'ready', 'created_at' => now()];
        }
        foreach ($this->waiting($branch)->limit(3)->pluck('id') as $order) {
            $events[] = ['order_id' => $order, 'type' => 'near_turn', 'created_at' => now()];
        }
        if ($events !== []) {
            DB::table('order_queue_events')->insertOrIgnore($events);
        }
    }
}
