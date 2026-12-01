<?php

namespace App\Auth;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class EmployeeRoles
{
    public const ALL = ['staff', 'kitchen', 'manager', 'admin'];

    public static function forUser(object $user): array
    {
        $raw = [$user->role, ...self::active(DB::table('user_roles')->where('user_id', $user->id))->pluck('role')->all()];
        $roles = array_values(array_unique(array_filter(array_map(self::canonical(...), $raw))));
        $roles = array_values(array_intersect(array_unique([self::canonical($user->role), ...self::ALL]), $roles));
        if ($user->branch_grants_scoped) {
            $scoped = self::active(DB::table('workspace_branch_grants')->where('user_id', $user->id))->distinct()->pluck('role')->all();
            $admin = self::active(DB::table('user_roles')->where('user_id', $user->id)->where('role', 'admin'))->exists();

            return array_values(array_filter($roles, fn ($role) => $role === 'admin' ? $admin : in_array($role, $scoped, true)));
        }

        return $roles;
    }

    public static function active(Builder $query): Builder
    {
        return $query->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    public static function assignments(object $user): array
    {
        if (! $user->branch_grants_scoped) {
            $branches = DB::table('user_branches')->where('user_id', $user->id)->orderBy('branch_id')->pluck('branch_id')->all();

            return array_map(fn ($role) => ['role' => $role, 'branch_ids' => $role === 'admin' ? [] : $branches, 'starts_at' => null, 'expires_at' => null], self::forUser($user));
        }
        $result = DB::table('workspace_branch_grants')->where('user_id', $user->id)->orderBy('role')->orderBy('branch_id')
            ->get(['role', 'branch_id', 'starts_at', 'expires_at'])->map(fn ($g) => ['role' => $g->role, 'branch_ids' => [$g->branch_id], 'starts_at' => $g->starts_at, 'expires_at' => $g->expires_at])->all();
        $admin = DB::table('user_roles')->where('user_id', $user->id)->where('role', 'admin')->first();
        if ($admin) {
            $result[] = ['role' => 'admin', 'branch_ids' => [], 'starts_at' => $admin->starts_at, 'expires_at' => $admin->expires_at];
        }

        return $result;
    }

    public static function scopes(object $user): array
    {
        $roles = array_intersect(self::forUser($user), ['staff', 'kitchen', 'manager']);
        if (! $user->branch_grants_scoped) {
            $branches = DB::table('user_branches')->where('user_id', $user->id)->orderBy('branch_id')->pluck('branch_id')->all();

            return array_fill_keys($roles, $branches);
        }
        $rows = self::active(DB::table('workspace_branch_grants')->where('user_id', $user->id))->orderBy('branch_id')->get()->groupBy('role');
        $result = [];
        foreach ($roles as $role) {
            $result[$role] = $rows->get($role, collect())->pluck('branch_id')->all();
        }

        return $result;
    }

    // Called with the user row locked, before adding a role or branch.
    public static function scopeLegacyGrants(object $user): void
    {
        if ($user->branch_grants_scoped) {
            return;
        }
        if (in_array('admin', self::forUser($user), true)) {
            DB::table('user_roles')->insertOrIgnore(['user_id' => $user->id, 'role' => 'admin']);
        }
        foreach (self::scopes($user) as $role => $branches) {
            foreach ($branches as $branch) {
                DB::table('workspace_branch_grants')->insertOrIgnore(['user_id' => $user->id, 'role' => $role, 'branch_id' => $branch]);
            }
        }
        DB::table('users')->where('id', $user->id)->update(['branch_grants_scoped' => true]);
    }

    public static function canonical(?string $role): ?string
    {
        return match ($role) {
            'cashier', 'staff' => 'staff',
            'kitchen', 'manager', 'admin' => $role,
            default => null,
        };
    }

    public static function identityUser(array $identity): object
    {
        $user = DB::table('users')->where('firebase_uid', $identity['uid'])->first();
        if ($user !== null) {
            if ($user->status !== 'active') {
                AccountDenial::Locked->reject();
            }

            return $user;
        }
        DB::table('users')->upsert([[
            'firebase_uid' => $identity['uid'], 'name' => mb_substr($identity['name'] ?: 'Khách hàng', 0, 150),
            'email' => mb_substr($identity['email'], 0, 254), 'role' => null, 'status' => 'active',
            'created_at' => now(), 'updated_at' => now(),
        ]], ['firebase_uid'], ['firebase_uid']);
        $user = DB::table('users')->where('firebase_uid', $identity['uid'])->first();
        if ($user->status !== 'active') {
            AccountDenial::Locked->reject();
        }

        return $user;
    }
}
