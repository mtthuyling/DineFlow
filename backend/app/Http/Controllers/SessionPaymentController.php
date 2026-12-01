<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use App\Orders\SessionPayment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SessionPaymentController extends Controller
{
    public function request(Request $request, SessionPayment $payments): JsonResponse
    {
        $method = $request->validate(['method' => ['required', Rule::in(['cash', 'bank'])]])['method'];

        return $this->data($payments->request($request->attributes->get('table_participant'), $method));
    }

    public function cancelGuest(Request $request, string $payment, SessionPayment $payments): JsonResponse
    {
        return $this->data($payments->cancel($payment, $request->attributes->get('table_participant')));
    }

    public function confirm(Request $request, string $branch, string $payment, SessionPayment $payments): JsonResponse
    {
        $actor = $this->authorize($request, $branch, $payment);
        $fields = $request->validate([
            'verified' => ['required', 'accepted'], 'transaction_id' => ['sometimes', 'string', 'max:128'],
            'amount' => ['sometimes', 'integer', 'min:1'],
        ]);

        return $this->data($payments->confirm($payment, $actor, true, $fields['transaction_id'] ?? null, $fields['amount'] ?? null));
    }

    public function cancel(Request $request, string $branch, string $payment, SessionPayment $payments): JsonResponse
    {
        $actor = $this->authorize($request, $branch, $payment);

        return $this->data($payments->cancel($payment, $actor, true));
    }

    public function refund(Request $request, string $branch, string $payment, SessionPayment $payments): JsonResponse
    {
        $actor = $this->authorize($request, $branch, $payment, RestaurantAccess::RestaurantManage);
        RestaurantAccess::RestaurantManage->authorizeAccount($actor);
        $fields = $request->validate([
            'verified' => ['required', 'accepted'], 'amount' => ['required', 'integer', 'min:1'],
            'transaction_id' => ['required', 'string', 'max:128'], 'reason' => ['required', 'string', 'max:300'],
        ]);

        return $this->data($payments->refund($payment, $actor, $fields['amount'], $fields['transaction_id'], $fields['reason']));
    }

    private function authorize(Request $request, string $branch, string $payment, RestaurantAccess $permission = RestaurantAccess::Payment): array
    {
        $actor = $request->attributes->get('dineflow_account');
        $permission->authorize($actor, $branch);
        abort_unless(DB::table('payments')->where('id', $payment)->where('branch_id', $branch)->exists(), 404);

        return $actor;
    }

    private function data(array $data): JsonResponse
    {
        return response()->json(['data' => $data])->header('Cache-Control', 'no-store');
    }
}
