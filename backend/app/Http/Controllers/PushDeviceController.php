<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PushDeviceController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $fields = $request->validate([
            'token' => ['required', 'string', 'min:20', 'max:4096'],
            'platform' => ['required', Rule::in(['android', 'ios', 'web'])],
        ]);
        $userId = $request->attributes->get('dineflow_account')['id'];
        // Token được mã hóa trong DB, endpoint chỉ trả trạng thái.
        DB::table('push_devices')->upsert([[
            'user_id' => $userId, 'token_hash' => hash('sha256', $fields['token']),
            'token' => Crypt::encryptString($fields['token']), 'platform' => $fields['platform'],
            'created_at' => now(), 'updated_at' => now(),
        ]], ['token_hash'], ['user_id', 'token', 'platform', 'updated_at']);

        return response()->json(['data' => ['registered' => true]])->header('Cache-Control', 'no-store');
    }

    public function destroy(Request $request): JsonResponse
    {
        $fields = $request->validate(['token' => ['required', 'string', 'max:4096']]);
        DB::table('push_devices')->where('user_id', $request->attributes->get('dineflow_account')['id'])
            ->where('token_hash', hash('sha256', $fields['token']))->delete();

        return response()->json(['data' => ['registered' => false]])->header('Cache-Control', 'no-store');
    }
}
