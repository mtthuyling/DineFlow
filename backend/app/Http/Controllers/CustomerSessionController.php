<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use App\Orders\LiveOrderQueue;
use App\Orders\SessionPayment;
use App\Orders\TableOrder;
use App\Orders\TableParticipation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CustomerSessionController extends Controller
{
    public function join(Request $request, TableParticipation $participation): JsonResponse
    {
        $fields = $request->validate(['branch_id' => ['required', 'string', 'max:50'], 'code' => ['required', 'string', 'max:150']]);

        return $this->data($participation->join($request->attributes->get('firebase_identity'), $fields['branch_id'], $fields['code']));
    }

    public function show(Request $request): JsonResponse
    {
        $session = $request->attributes->get('table_participant');
        $orders = DB::table('orders')->where('table_session_id', $session->id)->orderBy('created_at')->orderBy('id')->get();
        $valid = $orders->where('status', '!=', 'cancelled');
        $payment = $session->payment_lock_id === null ? null : DB::table('payments')->find($session->payment_lock_id);

        return $this->data([
            'id' => $session->id, 'branch_id' => $session->branch_id, 'table_name' => $session->table_name,
            'closed' => $session->closed_at !== null, 'orders' => $orders->map(fn ($order) => TableOrder::receipt($order))->all(),
            'total' => (int) $valid->sum('total'),
            'unpaid_total' => (int) $valid->where('status', '!=', 'paid')->sum('total'),
            'can_cancel_payment' => $payment !== null && (int) $payment->requested_by === (int) $session->user_id,
            'payment' => $payment === null ? null : app(SessionPayment::class)->receipt($payment),
            'service_requests' => DB::table('session_service_requests')->where('table_session_id', $session->id)
                ->where('status', 'pending')->get(['id', 'note', 'status'])->all(),
        ]);
    }

    public function support(Request $request): JsonResponse
    {
        $session = $request->attributes->get('table_participant');
        abort_if($session->closed_at !== null, 409);
        $note = $request->validate(['note' => ['required', 'string', 'max:300']])['note'];
        $id = DB::transaction(function () use ($session, $note) {
            app(LiveOrderQueue::class)->lockBranch($session->branch_id);
            abort_unless(DB::table('table_sessions')->where('id', $session->id)->whereNull('closed_at')->where('expires_at', '>', now())->lockForUpdate()->first(), 409);
            $existing = DB::table('session_service_requests')->where('table_session_id', $session->id)
                ->where('user_id', $session->user_id)->where('status', 'pending')->first();

            return $existing?->id ?? DB::table('session_service_requests')->insertGetId([
                'table_session_id' => $session->id, 'user_id' => $session->user_id, 'note' => $note,
                'created_at' => now(), 'updated_at' => now(),
            ]);

        }, 5);

        return $this->data(['id' => $id, 'status' => 'pending']);
    }

    public function desk(Request $request, string $branch): JsonResponse
    {
        RestaurantAccess::TableService->authorize($request->attributes->get('dineflow_account'), $branch);
        $participants = DB::table('session_participants as participant')
            ->join('users', 'users.id', '=', 'participant.user_id')
            ->join('table_sessions as session', 'session.id', '=', 'participant.table_session_id')
            ->join('dining_tables as dining', 'dining.id', '=', 'session.table_id')
            ->where('dining.branch_id', $branch)->where('participant.status', 'pending')->whereNull('session.closed_at')
            ->where('session.expires_at', '>', now())->orderBy('participant.id')
            ->get(['participant.id', 'users.name', 'dining.name as table_name']);
        $support = DB::table('session_service_requests as support')
            ->join('table_sessions as session', 'session.id', '=', 'support.table_session_id')
            ->join('dining_tables as dining', 'dining.id', '=', 'session.table_id')
            ->where('dining.branch_id', $branch)->where('support.status', 'pending')->orderBy('support.id')
            ->get(['support.id', 'support.note', 'dining.name as table_name']);
        $payments = DB::table('payments as payment')->join('table_sessions as session', 'session.id', '=', 'payment.table_session_id')
            ->join('dining_tables as dining', 'dining.id', '=', 'session.table_id')
            ->where('payment.branch_id', $branch)->where('payment.status', 'pending')->orderBy('payment.created_at')
            ->get(['payment.id', 'payment.method', 'payment.amount', 'payment.reference', 'payment.is_demo', 'dining.name as table_name']);

        return $this->data(['participants' => $participants, 'support' => $support, 'payments' => $payments]);
    }

    public function approve(Request $request, string $branch, string $participant): JsonResponse
    {
        RestaurantAccess::TableService->authorize($request->attributes->get('dineflow_account'), $branch);
        $status = $request->validate(['status' => ['required', Rule::in(['approved', 'revoked'])]])['status'];
        $row = DB::table('session_participants as p')->join('table_sessions as s', 's.id', '=', 'p.table_session_id')
            ->join('dining_tables as d', 'd.id', '=', 's.table_id')->where('d.branch_id', $branch)
            ->where('p.id', $participant)->whereNull('s.closed_at')->where('s.expires_at', '>', now())->first(['p.id']);
        abort_if($row === null, 404);
        DB::table('session_participants')->where('id', $participant)->update([
            'status' => $status, 'approved_by' => $request->attributes->get('dineflow_account')['id'], 'updated_at' => now(),
        ]);

        return $this->data(['status' => $status]);
    }

    public function resolveSupport(Request $request, string $branch, string $support): JsonResponse
    {
        RestaurantAccess::TableService->authorize($request->attributes->get('dineflow_account'), $branch);
        $row = DB::table('session_service_requests as r')->join('table_sessions as s', 's.id', '=', 'r.table_session_id')
            ->join('dining_tables as d', 'd.id', '=', 's.table_id')->where('d.branch_id', $branch)->where('r.id', $support)->first(['r.id']);
        abort_if($row === null, 404);
        DB::table('session_service_requests')->where('id', $support)->update(['status' => 'resolved', 'updated_at' => now()]);

        return $this->data(['status' => 'resolved']);
    }

    private function data(array $data): JsonResponse
    {
        return response()->json(['data' => $data])->header('Cache-Control', 'no-store');
    }
}
