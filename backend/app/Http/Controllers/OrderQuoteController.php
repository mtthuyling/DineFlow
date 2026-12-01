<?php

namespace App\Http\Controllers;

use App\Orders\TableOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class OrderQuoteController extends Controller
{
    public function table(Request $request, TableOrder $orders): JsonResponse
    {
        $branch = $request->validate(['branch_id' => ['required', 'string', 'max:50']])['branch_id'];

        return response()->json(['data' => $orders->table($request->attributes->get('order_session_code'), $branch)])
            ->header('Cache-Control', 'no-store');
    }

    public function show(Request $request, string $order, TableOrder $orders): JsonResponse
    {
        $branch = $request->validate(['branch_id' => ['required', 'string', 'max:50']])['branch_id'];

        return response()->json(['data' => $orders->show($request->attributes->get('order_session_code'), $branch, $order)])
            ->header('Cache-Control', 'no-store');
    }

    public function __invoke(Request $request, TableOrder $orders): JsonResponse
    {
        $input = $request->validate(TableOrder::itemRules());

        return response()->json(['data' => $orders->quote($request->attributes->get('order_session_code'), $input)])
            ->header('Cache-Control', 'no-store');
    }

    public function store(Request $request, TableOrder $orders): JsonResponse
    {
        $input = $request->validate(TableOrder::itemRules() + [
            'quote_version' => ['required', 'string', 'regex:/\A[a-f0-9]{64}\z/'],
        ]);
        $key = $request->header('Idempotency-Key');
        if (! is_string($key) || ! preg_match('/\A[a-f0-9]{32}\z/', $key)) {
            throw ValidationException::withMessages(['idempotency_key' => 'A valid idempotency key is required.']);
        }

        [$receipt, $created] = $orders->place($request->attributes->get('order_session_code'), $key, $input, $request->attributes->get('table_participant')->user_id);

        return response()->json(['data' => $receipt], $created ? 201 : 200)
            ->header('Cache-Control', 'no-store');
    }
}
