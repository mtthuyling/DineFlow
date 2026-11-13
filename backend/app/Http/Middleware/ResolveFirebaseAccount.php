<?php

namespace App\Http\Middleware;

use App\Auth\FirebaseTokenVerifier;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class ResolveFirebaseAccount
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();
        abort_unless(is_string($token) && $token !== '', 401);
        $identity = app(FirebaseTokenVerifier::class)->verify($token);

        $users = DB::table('users');
        $account = (clone $users)->where('firebase_uid', $identity['uid'])->first();

        // Quyền cũ được nhập theo UID trước khi bật tự cấp tài khoản khách.
        // Khi hai request cùng đến, ràng buộc unique và upsert giữ role/status đã cấp.
        if ($account === null && config('dineflow.customer_provisioning') === true) {
            $users->upsert([[
                'firebase_uid' => $identity['uid'],
                'email' => mb_substr($identity['email'], 0, 254),
                'name' => mb_substr($identity['name'] ?: 'Thành viên', 0, 150),
                'role' => 'customer',
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ]], ['firebase_uid'], ['firebase_uid']);
            $account = $users->where('firebase_uid', $identity['uid'])->first();
        }
        abort_unless($account?->status === 'active', 403, 'Account access denied.');

        $branches = DB::table('user_branches')
            ->where('user_id', $account->id)->orderBy('branch_id')->pluck('branch_id')->all();
        abort_if(! in_array($account->role, ['customer', 'admin'], true) && $branches === [], 403);

        $request->attributes->set('dineflow_account', [
            'id' => $account->id,
            'role' => $account->role,
            'status' => $account->status,
            'branch_ids' => $branches,
        ]);

        return $next($request);
    }
}
