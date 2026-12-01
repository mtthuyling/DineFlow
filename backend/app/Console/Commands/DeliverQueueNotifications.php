<?php

namespace App\Console\Commands;

use App\Orders\LiveOrderQueue;
use App\Orders\QueuePushDelivery;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class DeliverQueueNotifications extends Command
{
    protected $signature = 'dineflow:deliver-queue-notifications {--limit=100}';

    protected $description = 'Deliver pending live queue notifications through Firebase Cloud Messaging';

    public function handle(QueuePushDelivery $delivery): int
    {
        if (! config('dineflow.push_enabled')) {
            $this->info('FCM delivery is disabled. Queue events remain stored.');

            return self::SUCCESS;
        }
        $limit = filter_var($this->option('limit'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 500]]);
        if ($limit === false) {
            $this->error('Limit must be between 1 and 500.');

            return self::FAILURE;
        }
        foreach (DB::table('orders')->whereIn('status', LiveOrderQueue::WAITING)->distinct()->pluck('branch_id') as $branch) {
            DB::transaction(function () use ($branch): void {
                $queue = app(LiveOrderQueue::class);
                $queue->lockBranch($branch);
                $queue->sync($branch);
            }, 5);
        }
        $counts = $delivery->deliver($limit);
        $this->info('Sent '.$counts['sent'].', obsolete '.$counts['obsolete'].', unknown '.$counts['unknown'].'.');

        return $counts['unknown'] === 0 ? self::SUCCESS : self::FAILURE;
    }
}
