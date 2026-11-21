<?php

namespace App\Orders;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SessionPayment
{
    public function request(object $scope, string $method): array
    {
        return DB::transaction(function () use ($scope, $method): array {
            app(LiveOrderQueue::class)->lockBranch($scope->branch_id);
            $session = DB::table('table_sessions')->where('id', $scope->id)->lockForUpdate()->first();
            abort_unless($session->closed_at === null && $session->expires_at > now()->toDateTimeString(), 409, 'Session is closed.');
            if ($session->payment_lock_id !== null) {
                $existing = DB::table('payments')->find($session->payment_lock_id);
                abort_unless($existing->method === $method && $existing->status === 'pending', 409, 'Payment is already locked.');

                return $this->receipt($existing);
            }
            $orders = DB::table('orders')->where('table_session_id', $session->id)
                ->whereNotIn('status', ['paid', 'cancelled'])->orderBy('id')->lockForUpdate()->get();
            abort_if($orders->isEmpty() || $orders->contains(fn ($order) => $order->status !== 'served'),
                409, 'All dishes must be served before requesting payment.');
            $amount = (int) $orders->sum('total');
            abort_unless($amount > 0, 409);
            $demo = config('dineflow.payment_demo') === true;
            abort_if($demo && ! app()->environment('local', 'testing', 'development'), 503);
            $bank = null;
            if ($method === 'bank') {
                $bank = $demo ? ['bin' => '970436', 'account' => '0000000000', 'name' => 'DINEFLOW DEMO']
                    : ['bin' => config('dineflow.bank_bin'), 'account' => config('dineflow.bank_account'),
                        'name' => config('dineflow.bank_name')];
                abort_unless(is_string($bank['name']) && $bank['name'] !== '', 503, 'Bank details are not configured.');
            }
            $id = (string) Str::ulid();
            $reference = 'DF'.strtoupper(bin2hex(random_bytes(9)));
            if ($bank !== null) {
                VietQrPayload::make((string) $bank['bin'], (string) $bank['account'], $amount, $reference);
            }
            DB::table('payments')->insert([
                'id' => $id, 'table_session_id' => $session->id, 'branch_id' => $scope->branch_id,
                'requested_by' => $scope->user_id, 'method' => $method, 'amount' => $amount,
                'reference' => $reference, 'is_demo' => $demo,
                'order_ids' => json_encode($orders->pluck('id')->all(), JSON_THROW_ON_ERROR),
                'bank_details' => $bank === null ? null : json_encode($bank, JSON_THROW_ON_ERROR),
                'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('table_sessions')->where('id', $session->id)->update(['payment_lock_id' => $id]);

            return $this->receipt(DB::table('payments')->find($id));
        }, 5);
    }

    public function confirm(string $id, array $actor, bool $verified, ?string $externalId, ?int $receivedAmount): array
    {
        $snapshot = DB::table('payments')->find($id);
        abort_if($snapshot === null, 404);

        return DB::transaction(function () use ($snapshot, $id, $actor, $verified, $externalId, $receivedAmount): array {
            app(LiveOrderQueue::class)->lockBranch($snapshot->branch_id);
            $session = DB::table('table_sessions')->where('id', $snapshot->table_session_id)->lockForUpdate()->first();
            $payment = DB::table('payments')->where('id', $id)->lockForUpdate()->first();
            if ($payment->status === 'paid') {
                if ($payment->method === 'bank') {
                    $sameReceipt = $receivedAmount === (int) $payment->amount
                        && DB::table('payment_transactions')->where('payment_id', $id)
                            ->where('kind', 'receipt')->where('external_id', $externalId)->exists();
                    abort_unless($sameReceipt, 409, 'Payment was settled with another receipt.');
                }

                return $this->receipt($payment);
            }
            abort_unless($verified && $payment->status === 'pending' && $session->payment_lock_id === $id, 409);
            $ids = json_decode($payment->order_ids, true, flags: JSON_THROW_ON_ERROR);
            $orders = DB::table('orders')->where('table_session_id', $session->id)->whereIn('id', $ids)->lockForUpdate()->get();
            abort_unless($orders->count() === count($ids) && $orders->every(fn ($order) => $order->status === 'served')
                && (int) $orders->sum('total') === (int) $payment->amount, 409, 'Invoice changed.');
            if ($payment->method === 'bank') {
                abort_unless(is_string($externalId) && $externalId !== '' && $receivedAmount === (int) $payment->amount, 422,
                    'Verify the bank transaction and exact amount.');
            }
            $provider = $payment->method === 'cash' ? 'cash' : ($payment->is_demo ? 'demo_bank' : 'manual_bank');
            $transaction = $payment->method === 'cash' ? 'cash-'.$id : $externalId;
            abort_if(DB::table('payment_transactions')->where('provider', $provider)->where('external_id', $transaction)->exists(),
                409, 'Transaction was already used.');
            $inserted = DB::table('payment_transactions')->insertOrIgnore([
                'payment_id' => $id, 'provider' => $provider, 'external_id' => $transaction,
                'kind' => 'receipt', 'amount' => $payment->amount, 'verified_by' => $actor['id'],
                'created_at' => now(), 'updated_at' => now(),
            ]);
            abort_unless($inserted === 1, 409, 'Transaction was already used.');
            DB::table('orders')->whereIn('id', $ids)->update([
                'status' => 'paid', 'paid_by' => $actor['id'], 'paid_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('payments')->where('id', $id)->update([
                'status' => 'paid', 'paid_at' => now(), 'confirmed_by' => $actor['id'], 'updated_at' => now(),
            ]);

            return $this->receipt(DB::table('payments')->find($id));
        }, 5);
    }

    public function cancel(string $id, object|array $scope, bool $staff = false): array
    {
        $payment = DB::table('payments')->find($id);
        abort_if($payment === null, 404);
        if (! $staff) {
            abort_unless($payment->table_session_id === $scope->id && (int) $payment->requested_by === (int) $scope->user_id, 403);
        }

        return DB::transaction(function () use ($id, $payment): array {
            app(LiveOrderQueue::class)->lockBranch($payment->branch_id);
            $current = DB::table('payments')->where('id', $id)->lockForUpdate()->first();
            abort_unless(in_array($current->status, ['pending', 'cancelled'], true), 409, 'Payment has already been settled.');
            DB::table('payments')->where('id', $id)->update(['status' => 'cancelled', 'updated_at' => now()]);
            DB::table('table_sessions')->where('id', $current->table_session_id)->where('payment_lock_id', $id)
                ->update(['payment_lock_id' => null]);

            return $this->receipt(DB::table('payments')->find($id));
        }, 5);
    }

    public function refund(string $id, array $actor, int $amount, string $reference, string $reason): array
    {
        $payment = DB::table('payments')->find($id);
        abort_if($payment === null, 404);

        return DB::transaction(function () use ($payment, $id, $actor, $amount, $reference, $reason): array {
            app(LiveOrderQueue::class)->lockBranch($payment->branch_id);
            $row = DB::table('payments')->where('id', $id)->lockForUpdate()->first();
            $existing = DB::table('payment_transactions')->where('provider', 'manual_refund')->where('external_id', $reference)->first();
            if ($existing !== null) {
                abort_unless($existing->payment_id === $id && (int) $existing->amount === $amount, 409);

                return $this->receipt($row);
            }
            abort_unless(in_array($row->status, ['paid', 'partially_refunded'], true)
                && $amount > 0 && $amount <= $row->amount - $row->refunded_amount, 409);
            $inserted = DB::table('payment_transactions')->insertOrIgnore([
                'payment_id' => $id, 'provider' => 'manual_refund', 'external_id' => $reference,
                'kind' => 'refund', 'amount' => $amount, 'verified_by' => $actor['id'], 'reason' => $reason,
                'created_at' => now(), 'updated_at' => now(),
            ]);
            abort_unless($inserted === 1, 409, 'Refund reference was already used.');
            $total = $row->refunded_amount + $amount;
            DB::table('payments')->where('id', $id)->update([
                'refunded_amount' => $total, 'status' => $total === (int) $row->amount ? 'refunded' : 'partially_refunded',
                'updated_at' => now(),
            ]);

            return $this->receipt(DB::table('payments')->find($id));
        }, 5);
    }

    public function receipt(object $payment): array
    {
        $bank = $payment->bank_details === null ? null : json_decode($payment->bank_details, true, flags: JSON_THROW_ON_ERROR);

        return [
            'id' => $payment->id, 'method' => $payment->method, 'status' => $payment->status,
            'amount' => (int) $payment->amount, 'refunded_amount' => (int) $payment->refunded_amount,
            'reference' => $payment->reference, 'is_demo' => (bool) $payment->is_demo, 'bank' => $bank,
            'qr_payload' => $bank === null ? null : VietQrPayload::make($bank['bin'], $bank['account'], (int) $payment->amount, $payment->reference),
        ];
    }
}
