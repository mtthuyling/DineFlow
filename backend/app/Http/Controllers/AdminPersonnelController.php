<?php

namespace App\Http\Controllers;

use App\Auth\AccessAudit;
use App\Auth\EmployeeRoles;
use App\Auth\RestaurantAccess;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Kreait\Firebase\Contract\Auth;
use Kreait\Firebase\Exception\Auth\UserNotFound;
use Kreait\Firebase\Exception\FirebaseException;

class AdminPersonnelController extends Controller
{
    private const ROLES = ['staff', 'kitchen', 'manager'];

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
        $page->through(function (object $user) use ($assignments, $scoped): object {
            $user->role = EmployeeRoles::canonical($user->role) ?? (EmployeeRoles::forUser($user)[0] ?? null);
            $grants = $user->branch_grants_scoped
                ? $scoped->get($user->id, collect())->where('role', $user->role)
                : $assignments->get($user->id, collect());
            $user->branch_ids = $grants->pluck('branch_id')->all();
            unset($user->branch_grants_scoped);

            return $user;
        });

        return $this->data($page->items(), meta: ['last_page' => $page->lastPage()]);
    }

    public function store(Request $request, string $branch): JsonResponse
    {
        $actor = $request->attributes->get('dineflow_account');
        RestaurantAccess::Personnel->authorize($actor, $branch);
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
        try {
            $account = DB::transaction(function () use ($fields, $identity, $branch, $actor): object {
                $id = DB::table('users')->insertGetId($fields + [
                    'email' => $identity->email, 'status' => 'active', 'created_at' => now(), 'updated_at' => now(),
                ]);
                DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => $branch]);

                AccessAudit::record($actor['id'], $id, 'staff.created', [
                    'role' => $fields['role'], 'branch_id' => $branch,
                ]);

                return $this->profile($id);
            }, 5);
        } catch (UniqueConstraintViolationException) {
            abort(409, 'This Firebase UID already has a Laravel account.');
        }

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

        return $this->data(DB::transaction(function () use ($user, $fields, $actor): object {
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
        }, 5));
    }

    private function profile(int|string $id): object
    {
        $user = DB::table('users')->where('id', $id)->first(['id', 'name', 'email', 'role', 'status', 'branch_grants_scoped']);
        $user->role = EmployeeRoles::canonical($user->role) ?? (EmployeeRoles::forUser($user)[0] ?? null);
        $user->branch_ids = EmployeeRoles::scopes($user)[$user->role] ?? [];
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
