<?php

namespace App\Http\Controllers;

use App\Auth\AccessAudit;
use App\Auth\EmployeeRoles;
use App\Auth\FirestoreProfileSync;
use App\Auth\RestaurantAccess;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Kreait\Firebase\Contract\Auth;
use Kreait\Firebase\Exception\Auth\EmailExists;
use Kreait\Firebase\Exception\Auth\UserNotFound;
use Kreait\Firebase\Exception\FirebaseException;

class AdminPersonnelController extends Controller
{
    private const ROLES = ['staff', 'kitchen', 'manager'];

    private const SUPPORT_ROLES = ['staff', 'kitchen', 'manager'];

    public function index(Request $request, string $branch): JsonResponse
    {
        RestaurantAccess::Personnel->authorize($request->attributes->get('dineflow_account'), $branch);
        $filters = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $page = DB::table('users')->join('user_branches', 'users.id', '=', 'user_branches.user_id')
            ->where('branch_id', $branch)->where(fn ($q) => $q->whereIn('users.role', ['cashier', 'manager', ...self::ROLES])->orWhereIn('users.id', DB::table('user_roles')->select('user_id')->whereIn('role', self::ROLES)))
            ->where(fn ($q) => $q->whereNull('users.role')->orWhere('users.role', '!=', 'admin'))
            ->whereNotIn('users.id', DB::table('user_roles')->select('user_id')->where('role', 'admin'))->orderBy('users.name')->orderBy('users.id')
            ->paginate(30, ['users.id', 'users.name', 'users.email', 'users.role', 'users.status', 'users.branch_grants_scoped'], page: $filters['page'] ?? 1);
        $assignments = DB::table('user_branches')->whereIn('user_id', $page->getCollection()->pluck('id'))
            ->orderBy('branch_id')->get(['user_id', 'branch_id'])->groupBy('user_id');
        $scoped = DB::table('workspace_branch_grants')->whereIn('user_id', $page->getCollection()->pluck('id'))
            ->orderBy('branch_id')->get(['user_id', 'role', 'branch_id'])->groupBy('user_id');
        $extraRoles = DB::table('user_roles')->whereIn('user_id', $page->getCollection()->pluck('id'))->get(['user_id', 'role'])->groupBy('user_id');
        $page->through(function (object $user) use ($assignments, $scoped, $extraRoles, $branch): object {
            $user->roles = array_values(array_unique(array_filter(array_map(EmployeeRoles::canonical(...), [
                $user->role, ...$extraRoles->get($user->id, collect())->pluck('role')->all(),
            ]))));
            $user->role = EmployeeRoles::canonical($user->role) ?? ($user->roles[0] ?? null);
            $grants = $user->branch_grants_scoped
                ? $scoped->get($user->id, collect())->where('role', $user->role)
                : $assignments->get($user->id, collect());
            $user->branch_ids = $grants->pluck('branch_id')->all();
            $user->branch_workspaces = array_values(array_filter($user->roles, fn ($role) => $user->branch_grants_scoped
                ? $scoped->get($user->id, collect())->where('role', $role)->where('branch_id', $branch)->isNotEmpty()
                : true));
            unset($user->branch_grants_scoped);

            return $user;
        });

        return $this->data($page->items(), meta: ['last_page' => $page->lastPage()]);
    }

    public function store(Request $request, string $branch): JsonResponse
    {
        $actor = $request->attributes->get('dineflow_account');
        RestaurantAccess::Personnel->authorize($actor, $branch);

        $creatingNew = ! $request->filled('firebase_uid');
        if ($creatingNew) {
            $fields = $request->validate([
                'name' => ['required', 'string', 'min:2', 'max:150'],
                'email' => ['required', 'email', 'max:254'],
                'password' => ['required', 'string', 'min:8', 'max:128'],
                'role' => ['required', Rule::in(self::ROLES)],
                'support_roles' => ['sometimes', 'array', 'list', 'max:3'],
                'support_roles.*' => ['required', 'distinct:strict', Rule::in(self::SUPPORT_ROLES)],
            ]);
            $email = mb_strtolower(trim($fields['email']));
            if (DB::table('users')->where('email', $email)->exists()) {
                abort(409, 'Email này đã có tài khoản nhân sự trong hệ thống.');
            }
            try {
                $identity = app(Auth::class)->createUser([
                    'email' => $email,
                    'password' => $fields['password'],
                    'displayName' => trim($fields['name']),
                    'emailVerified' => true,
                    'disabled' => false,
                ]);
            } catch (EmailExists) {
                abort(422, 'Email này đã tồn tại trên Firebase Authentication.');
            } catch (FirebaseException) {
                abort(503, 'Không thể tạo tài khoản trên Firebase lúc này.');
            }
            $uid = $identity->uid;
            $supportRoles = array_values(array_intersect(self::SUPPORT_ROLES, $fields['support_roles'] ?? []));
        } else {
            $fields = $request->validate([
                'firebase_uid' => ['required', 'string', 'max:128'],
                'role' => ['required', Rule::in(self::ROLES)],
                'name' => ['required', 'string', 'max:150'],
            ]);
            try {
                $identity = app(Auth::class)->getUser($fields['firebase_uid']);
            } catch (UserNotFound) {
                abort(422, 'Firebase account not found.');
            } catch (FirebaseException) {
                abort(503, 'Firebase account lookup is unavailable.');
            }
            abort_if($identity->disabled || ! $identity->emailVerified || empty($identity->email) || mb_strlen($identity->email) > 254,
                422, 'An enabled Firebase account with a verified email is required.');
            $uid = $fields['firebase_uid'];
            $email = $identity->email;
            $supportRoles = [];
        }

        try {
            $account = DB::transaction(function () use ($fields, $uid, $email, $branch, $actor, $supportRoles): object {
                $extraSupport = array_values(array_diff($supportRoles, [$fields['role']]));
                $scoped = count($extraSupport) > 0;
                $id = DB::table('users')->insertGetId([
                    'firebase_uid' => $uid,
                    'name' => trim($fields['name']),
                    'email' => $email,
                    'role' => $fields['role'],
                    'status' => 'active',
                    'branch_grants_scoped' => $scoped,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => $branch]);

                if ($scoped) {
                    $grantRoles = array_values(array_unique([$fields['role'], ...$supportRoles]));
                    foreach ($grantRoles as $grantRole) {
                        DB::table('workspace_branch_grants')->insertOrIgnore([
                            'user_id' => $id,
                            'role' => $grantRole,
                            'branch_id' => $branch,
                        ]);
                    }
                    foreach ($extraSupport as $extraRole) {
                        DB::table('user_roles')->insertOrIgnore([
                            'user_id' => $id,
                            'role' => $extraRole,
                        ]);
                    }
                }

                AccessAudit::record($actor['id'], $id, 'staff.created', [
                    'role' => $fields['role'], 'branch_id' => $branch,
                ]);

                return $this->profile($id);
            }, 5);
        } catch (UniqueConstraintViolationException) {
            abort(409, 'This Firebase UID already has a Laravel account.');
        }

        FirestoreProfileSync::sync(
            uid: $uid,
            name: $account->name,
            email: $account->email,
            role: (string) $account->role,
            status: (string) $account->status,
            branchId: $branch,
            roles: $account->roles ?? [],
        );

        return $this->data($account, 201);
    }

    public function update(Request $request, string $user): JsonResponse
    {
        $actor = $request->attributes->get('dineflow_account');
        RestaurantAccess::Personnel->authorizeAccount($actor);
        $fields = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'role' => ['sometimes', Rule::in(self::ROLES)],
            'status' => ['sometimes', Rule::in(['active', 'locked'])],
            'branch_ids' => ['sometimes', 'required', 'array', 'list', 'min:1', 'max:50'],
            'branch_ids.*' => ['required', 'string', 'max:50', 'distinct:strict', Rule::exists('branches', 'id')],
        ]);

        $updatedProfile = DB::transaction(function () use ($user, $fields, $actor): object {
            $account = DB::table('users')->where('id', $user);
            $profile = (clone $account)->lockForUpdate()->first();
            abort_if($profile === null, 404);
            $grants = EmployeeRoles::forUser($profile);
            abort_if(! array_intersect($grants, self::ROLES) || in_array('admin', $grants, true), 404);
            $primary = EmployeeRoles::canonical($profile->role) ?? $grants[0];
            $before = ['role' => $primary, 'status' => $profile->status, 'branches' => EmployeeRoles::scopes($profile)];
            if (isset($fields['branch_ids']) || isset($fields['role'])) {
                EmployeeRoles::scopeLegacyGrants($profile);
                $target = $fields['role'] ?? $primary;
                $scoped = DB::table('workspace_branch_grants')->where('user_id', $user);
                $assigned = $fields['branch_ids'] ?? (clone $scoped)->where('role', $primary)->pluck('branch_id')->all();
                (clone $scoped)->where('role', $primary)->delete();
                foreach ($assigned as $branch) {
                    DB::table('workspace_branch_grants')->insertOrIgnore(['user_id' => $user, 'role' => $target, 'branch_id' => $branch]);
                }
                if ($primary !== $target) {
                    DB::table('user_roles')->where('user_id', $user)->where('role', $primary)->delete();
                }
                $fields['branch_ids'] = (clone $scoped)->distinct()->pluck('branch_id')->all();
            }
            if (isset($fields['branch_ids'])) {
                $existing = DB::table('user_branches')->where('user_id', $user);
                (clone $existing)->whereNotIn('branch_id', $fields['branch_ids'])->delete();
                foreach (array_diff($fields['branch_ids'], $existing->pluck('branch_id')->all()) as $branch) {
                    DB::table('user_branches')->insert(['user_id' => $user, 'branch_id' => $branch]);
                }
                unset($fields['branch_ids']);
            }
            $account->update($fields + ['updated_at' => now()]);

            $updated = (clone $account)->first();
            $after = [
                'role' => EmployeeRoles::canonical($updated->role) ?? (EmployeeRoles::forUser($updated)[0] ?? null),
                'status' => $updated->status,
                'branches' => EmployeeRoles::scopes($updated),
            ];
            if ($before != $after) {
                AccessAudit::record($actor['id'], $profile->id, 'staff.access_changed', ['before' => $before, 'after' => $after]);
            }

            return $this->profile($user);
        }, 5);

        $uid = DB::table('users')->where('id', $user)->value('firebase_uid');
        if (is_string($uid) && $uid !== '') {
            FirestoreProfileSync::sync(
                uid: $uid,
                name: $updatedProfile->name,
                email: $updatedProfile->email,
                role: (string) $updatedProfile->role,
                status: (string) $updatedProfile->status,
                branchId: $updatedProfile->branch_ids[0] ?? null,
                roles: $updatedProfile->roles ?? [],
            );
        }

        return $this->data($updatedProfile);
    }

    public function workspaces(Request $request, string $branch, string $user): JsonResponse
    {
        RestaurantAccess::Personnel->authorize($request->attributes->get('dineflow_account'), $branch);
        $this->employeeInBranch($user, $branch);

        return $this->data($this->workspaceProfile($user, $branch));
    }

    public function updateWorkspaces(Request $request, string $branch, string $user): JsonResponse
    {
        $actor = $request->attributes->get('dineflow_account');
        RestaurantAccess::Personnel->authorize($actor, $branch);
        $fields = $request->validate([
            'roles' => ['present', 'array', 'list', 'max:3'],
            'roles.*' => ['required', 'distinct:strict', Rule::in(self::SUPPORT_ROLES)],
            'expected_roles' => ['present', 'array', 'list', 'max:3'],
            'expected_roles.*' => ['required', 'distinct:strict', Rule::in(self::SUPPORT_ROLES)],
        ]);

        $workspaceResult = DB::transaction(function () use ($actor, $branch, $user, $fields): object {
            $profile = $this->employeeInBranch($user, $branch, lock: true);
            $primary = EmployeeRoles::canonical($profile->role) ?? EmployeeRoles::forUser($profile)[0];
            $scopes = EmployeeRoles::scopes($profile);
            $current = $this->enabledSupportRoles($scopes, $branch);
            $requested = array_values(array_intersect(self::SUPPORT_ROLES, $fields['roles']));
            $expected = array_values(array_intersect(self::SUPPORT_ROLES, $fields['expected_roles']));
            // Repeating an already applied request is safe. A stale edit cannot overwrite a newer decision.
            abort_if($requested !== $current && $expected !== $current, 409, 'Workspace permissions changed. Reload before saving.');
            abort_if(in_array($primary, $current, true) && ! in_array($primary, $requested, true),
                422, 'The primary workspace cannot be removed here.');
            if ($requested === $current) {
                return $this->workspaceProfile($user, $branch);
            }
            EmployeeRoles::scopeLegacyGrants($profile);
            $grants = DB::table('workspace_branch_grants')->where('user_id', $user);
            // Old migrations may leave dormant alias rows. Adding a role must not activate those other branches.
            foreach (self::SUPPORT_ROLES as $role) {
                (clone $grants)->where('role', $role)->whereNotIn('branch_id', $scopes[$role] ?? [])->delete();
            }
            (clone $grants)->where('branch_id', $branch)->whereIn('role', self::SUPPORT_ROLES)->delete();
            foreach ($requested as $role) {
                DB::table('workspace_branch_grants')->insert(['user_id' => $user, 'role' => $role, 'branch_id' => $branch]);
            }
            foreach (self::SUPPORT_ROLES as $role) {
                $extra = DB::table('user_roles')->where('user_id', $user);
                if ((clone $grants)->where('role', $role)->exists()) {
                    if ($primary !== $role) {
                        DB::table('user_roles')->insertOrIgnore(['user_id' => $user, 'role' => $role]);
                    }
                } elseif ($primary !== $role) {
                    (clone $extra)->whereIn('role', $role === 'staff' ? ['staff', 'cashier'] : [$role])->delete();
                }
            }
            // Maintain the assignment index used by the personnel list, preserving every other workspace/branch.
            $branches = (clone $grants)->distinct()->pluck('branch_id')->all();
            DB::table('user_branches')->where('user_id', $user)->whereNotIn('branch_id', $branches)->delete();
            foreach ($branches as $assigned) {
                DB::table('user_branches')->insertOrIgnore(['user_id' => $user, 'branch_id' => $assigned]);
            }
            DB::table('users')->where('id', $user)->update(['updated_at' => now()]);
            AccessAudit::record($actor['id'], (int) $user, 'staff.workspaces_changed', [
                'branch_id' => $branch, 'before' => $current, 'after' => $requested,
            ]);

            return $this->workspaceProfile($user, $branch);
        }, 5);

        $uid = DB::table('users')->where('id', $user)->value('firebase_uid');
        if (is_string($uid) && $uid !== '') {
            FirestoreProfileSync::sync(
                uid: $uid,
                name: $workspaceResult->name,
                email: $workspaceResult->email,
                role: (string) $workspaceResult->role,
                status: (string) $workspaceResult->status,
                branchId: $workspaceResult->branch_ids[0] ?? $branch,
                roles: $workspaceResult->roles ?? [],
            );
        }

        return $this->data($workspaceResult);
    }

    private function employeeInBranch(string $id, string $branch, bool $lock = false): object
    {
        $query = DB::table('users')->where('id', $id);
        $user = ($lock ? $query->lockForUpdate() : $query)->first();
        abort_if($user === null, 404);
        $roles = EmployeeRoles::forUser($user);
        abort_if(! array_intersect($roles, self::ROLES) || in_array('admin', $roles, true), 404);
        abort_unless(DB::table('user_branches')->where('user_id', $id)->where('branch_id', $branch)->exists(), 404);

        return $user;
    }

    private function enabledSupportRoles(array $scopes, string $branch): array
    {
        return array_values(array_filter(self::SUPPORT_ROLES, fn ($role) => in_array($branch, $scopes[$role] ?? [], true)));
    }

    private function workspaceProfile(string $user, string $branch): object
    {
        $profile = $this->profile($user);
        $profile->branch_id = $branch;
        $profile->enabled_workspaces = $this->enabledSupportRoles((array) $profile->role_branch_ids, $branch);

        return $profile;
    }

    private function profile(int|string $id): object
    {
        $user = DB::table('users')->where('id', $id)->first(['id', 'name', 'email', 'role', 'status', 'branch_grants_scoped']);
        $user->role = EmployeeRoles::canonical($user->role) ?? (EmployeeRoles::forUser($user)[0] ?? null);
        $user->roles = EmployeeRoles::forUser($user);
        $scopes = EmployeeRoles::scopes($user);
        $user->branch_ids = $scopes[$user->role] ?? [];
        $user->role_branch_ids = (object) $scopes;
        unset($user->branch_grants_scoped);

        return $user;
    }

    private function data(object|array $data, int $status = 200, ?array $meta = null): JsonResponse
    {
        $body = ['data' => $data];
        if ($meta !== null) {
            $body['meta'] = $meta;
        }

        return response()->json($body, $status)->header('Cache-Control', 'no-store');
    }
}
