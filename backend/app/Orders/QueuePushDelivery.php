<?php

namespace App\Orders;

use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Kreait\Firebase\Contract\Messaging;
use Throwable;

class QueuePushDelivery
{
    public function deliver(int $limit = 100): array
    {
        $counts = ['sent' => 0, 'unknown' => 0, 'obsolete' => 0];
        if (! config('dineflow.push_enabled')) {
            return $counts;
        }
        $pending = DB::table('order_queue_events as events')
            ->join('order_push_subscriptions as subscriptions', 'subscriptions.order_id', '=', 'events.order_id')
            ->leftJoin('order_push_deliveries as deliveries', function ($join): void {
                $join->on('deliveries.event_id', '=', 'events.id')->on('deliveries.subscription_id', '=', 'subscriptions.id');
            })->whereNull('deliveries.id')->orderBy('events.id')->limit($limit)
            ->get(['events.id as event_id', 'subscriptions.id as subscription_id']);
        foreach ($pending as $row) {
            DB::table('order_push_deliveries')->insertOrIgnore((array) $row);
        }
        $deliveries = DB::table('order_push_deliveries')->where('status', 'pending')->orderBy('id')->limit($limit)->get();
        foreach ($deliveries as $delivery) {
            // Claim trước khi gửi. Khi timeout không gửi lại tự động để tránh push trùng.
            $claimed = DB::table('order_push_deliveries')->where('id', $delivery->id)->where('status', 'pending')
                ->update(['status' => 'sending', 'attempted_at' => now()]);
            if ($claimed !== 1) {
                continue;
            }
            $event = DB::table('order_queue_events')->find($delivery->event_id);
            $order = DB::table('orders')->find($event->order_id);
            $snapshot = app(LiveOrderQueue::class)->snapshot($order);
            $relevant = $event->type === 'ready' ? $snapshot['ready'] : $snapshot['near_turn'];
            if (! $relevant) {
                DB::table('order_push_deliveries')->where('id', $delivery->id)->update(['status' => 'obsolete']);
                $counts['obsolete']++;

                continue;
            }
            $subscription = DB::table('order_push_subscriptions')->find($delivery->subscription_id);
            $eventId = (string) $event->id;
            try {
                app(Messaging::class)->send([
                    'token' => Crypt::decryptString($subscription->token),
                    'notification' => [
                        'title' => 'DineFlow',
                        'body' => $event->type === 'ready' ? 'Đơn hàng của bạn đã sẵn sàng.' : 'Đơn hàng của bạn sắp đến lượt phục vụ.',
                    ],
                    'data' => ['event_id' => $eventId, 'type' => $event->type, 'order_id' => $order->id],
                    'android' => ['collapse_key' => 'queue-'.$eventId, 'notification' => ['tag' => 'queue-'.$eventId]],
                    'webpush' => ['notification' => ['tag' => 'queue-'.$eventId]],
                ]);
                DB::table('order_push_deliveries')->where('id', $delivery->id)
                    ->update(['status' => 'sent', 'delivered_at' => now()]);
                $counts['sent']++;
            } catch (Throwable) {
                DB::table('order_push_deliveries')->where('id', $delivery->id)->update(['status' => 'unknown']);
                $counts['unknown']++;
            }
        }

        return $counts;
    }
}
