<?php

namespace App\Http\Middleware;

use App\Auth\AccountDenial;
use App\Auth\EmployeeRoles;
use App\Auth\FirebaseTokenVerifier;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class ResolveFirebaseAccount
{
    private const ROLES = EmployeeRoles::ALL;

    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();
        abort_unless(is_string($token) && $token !== '', 401);
        $identity = app(FirebaseTokenVerifier::class)->verify($token);

        $users = DB::table('users');
        $account = (clone $users)->where('firebase_uid', $identity['uid'])->first();

        // Quyền cũ được nhập theo UID trước khi bật tự cấp tài khoản khách.
        // Khi hai request cùng đến, ràng buộc unique và upsert giữ role/status đã cấp.
        if ($account === null && ($request->routeIs('dineflow.auth.me') || config('dineflow.customer_provisioning') === true)) {
            $users->upsert([[
                'firebase_uid' => $identity['uid'],
                'email' => mb_substr($identity['email'], 0, 254),
                'name' => mb_substr($identity['name'] ?: 'Thành viên', 0, 150),
                'role' => null,
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ]], ['firebase_uid'], ['firebase_uid']);
            $account = $users->where('firebase_uid', $identity['uid'])->first();
        }
        if ($account === null) {
            AccountDenial::ProfileMissing->reject();
        }
        if ($account->status !== 'active') {
            AccountDenial::Locked->reject();
        }
        $roles = EmployeeRoles::forUser($account);
        $primary = EmployeeRoles::canonical($account->role) ?? ($roles[0] ?? null);
        $requested = $request->headers->all('X-DineFlow-Role');
        // Header chỉ chọn một quyền đã cấp. Client cũ luôn dùng vai trò chính.
        $activeRole = $requested[0] ?? $primary;
        if (count($requested) > 1 || ($activeRole !== null && (! in_array($activeRole, self::ROLES, true) || ! in_array($activeRole, $roles, true)))) {
            AccountDenial::RoleNotGranted->reject();
        }

        $branches = DB::table('user_branches')
            ->where('user_id', $account->id)->orderBy('branch_id')->pluck('branch_id')->all();
        $scopes = EmployeeRoles::scopes($account);
        if (in_array($activeRole, ['staff', 'kitchen', 'manager'], true)) {
            $branches = $scopes[$activeRole] ?? [];
        }
        $discoverRoles = $requested === [] && $request->routeIs('dineflow.auth.me');
        if ($branches === [] && $activeRole !== null && $activeRole !== 'admin' && ! $discoverRoles) {
            AccountDenial::BranchUnassigned->reject();
        }

        $request->attributes->set('dineflow_account', [
            'id' => $account->id,
            'role' => $primary,
            'role_branch_ids' => (object) $scopes,
            'roles' => $roles,
            'active_role' => $activeRole,
            'status' => $account->status,
            'branch_ids' => $branches,
        ]);

        return $next($request);
    }
}
