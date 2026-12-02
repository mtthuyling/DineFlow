<?php

namespace App\Http\Controllers;

use App\Auth\AccessAudit;
use App\Auth\EmployeeRoles;
use App\Auth\RestaurantAccess;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PersonnelAccessController extends Controller
{
    public function index(Request $request)
    {
        RestaurantAccess::Personnel->authorizeAccount($request->attributes->get('dineflow_account'));
        $fields = $request->validate(['search' => ['nullable', 'string', 'max:100'], 'page' => ['integer', 'min:1', 'max:10000']]);
        $search = trim($fields['search'] ?? '');
        $page = DB::table('users')->when($search !== '', fn ($q) => $q->where(fn ($q) => $q->where('name', 'like', "%$search%")->orWhere('email', 'like', "%$search%")))
            ->orderBy('name')->orderBy('id')->paginate(20, ['*'], page: $fields['page'] ?? 1);

        return response()->json(['data' => $page->getCollection()->map(fn ($u) => $this->profile($u))->all(), 'meta' => ['last_page' => $page->lastPage()]]);
    }

    public function show(Request $request, string $user)
    {
        RestaurantAccess::Personnel->authorizeAccount($request->attributes->get('dineflow_account'));

        return response()->json(['data' => $this->profile($this->user($user))]);
    }

    private function user(string $id): object
    {
        $user = DB::table('users')->where('id', $id)->first();
        abort_if($user === null, 404);

        return $user;
    }

    private function grants(object $user): array
    {
        if (! $user->branch_grants_scoped) {
            $branches = DB::table('user_branches')->where('user_id', $user->id)->orderBy('branch_id')->pluck('branch_id')->all();

            return array_map(fn ($role) => ['role' => $role, 'branch_ids' => $role === 'admin' ? [] : $branches, 'starts_at' => null, 'expires_at' => null, 'assigned_by' => null, 'assigned_at' => null], EmployeeRoles::forUser($user));
        }
        $result = [];
        foreach (DB::table('workspace_branch_grants')->where('user_id', $user->id)->orderBy('role')->orderBy('branch_id')->get()->groupBy('role') as $role => $rows) {
            // The editor uses one time window per role; preserve each differing legacy window as separate assignments.
            foreach ($rows->groupBy(fn ($r) => ($r->starts_at ?? '').'|'.($r->expires_at ?? '')) as $group) {
                $row = $group->first();
                $result[] = ['role' => $role, 'branch_ids' => $group->pluck('branch_id')->all(), 'starts_at' => $row->starts_at, 'expires_at' => $row->expires_at, 'assigned_by' => $row->assigned_by, 'assigned_at' => $row->assigned_at];
            }
        }
        $admin = DB::table('user_roles')->where('user_id', $user->id)->where('role', 'admin')->first();
        if ($admin) {
            $result[] = ['role' => 'admin', 'branch_ids' => [], 'starts_at' => $admin->starts_at, 'expires_at' => $admin->expires_at, 'assigned_by' => $admin->assigned_by, 'assigned_at' => $admin->assigned_at];
        }

        return $result;
    }

    private function profile(object $user): array
    {
        $grants = $this->grants($user);

        return ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'status' => $user->status,
            'primary_role' => EmployeeRoles::canonical($user->role), 'grants' => $grants,
            'effective_roles' => EmployeeRoles::forUser($user),
            'version' => hash('sha256', json_encode([$user->status, $user->role, $user->branch_grants_scoped, $grants], JSON_THROW_ON_ERROR))];
    }

    public function update(Request $request, string $user)
    {
        $actor = $request->attributes->get('dineflow_account');
        RestaurantAccess::Personnel->authorizeAccount($actor);
        $fields = $request->validate([
            'version' => ['required', 'string', 'size:64'], 'status' => ['required', Rule::in(['active', 'locked'])],
            'grants' => ['present', 'array', 'list', 'max:20'],
            'grants.*.role' => ['required', Rule::in(EmployeeRoles::ALL)],
            'grants.*.branch_ids' => ['present', 'array', 'list', 'max:50'],
            'grants.*.branch_ids.*' => ['required', 'string', 'max:50', Rule::exists('branches', 'id')],
            'grants.*.mode' => ['required', Rule::in(['permanent', 'today', 'custom'])],
            'grants.*.starts_at' => ['nullable', 'date'], 'grants.*.expires_at' => ['nullable', 'date'],
        ]);
        $assignments = [];
        $seen = [];
        foreach ($fields['grants'] as $grant) {
            $role = $grant['role'];
            $start = $end = null;
            if ($grant['mode'] === 'today') {
                $start = CarbonImmutable::now('Asia/Ho_Chi_Minh')->startOfDay()->utc();
                $end = $start->addDay();
            } elseif ($grant['mode'] === 'custom') {
                abort_unless(! empty($grant['starts_at']) && ! empty($grant['expires_at']), 422, 'Custom assignment requires start and expiry.');
                $start = CarbonImmutable::parse($grant['starts_at'])->utc();
                $end = CarbonImmutable::parse($grant['expires_at'])->utc();
                abort_unless($end > $start, 422, 'Invalid assignment window.');
            }
            $branches = $role === 'admin' ? [null] : $grant['branch_ids'];
            abort_if($role === 'admin' && $grant['branch_ids'] !== [], 422, 'Admin is a global workspace.');
            abort_if($role !== 'admin' && $branches === [], 422, 'Branch assignment is required.');
            foreach ($branches as $branch) {
                $key = $role.'|'.$branch;
                abort_if(isset($seen[$key]), 422, 'Duplicate role/branch.');
                $seen[$key] = true;
                $assignments[] = ['role' => $role, 'branch_id' => $branch, 'starts_at' => $start?->toDateTimeString(), 'expires_at' => $end?->toDateTimeString()];
            }
        }
        $result = DB::transaction(function () use ($fields, $assignments, $actor, $user) {
            // All access editors serialize on the Admin role row, protecting the last permanent active administrator.
            DB::table('roles')->where('code', 'admin')->lockForUpdate()->first();
            $target = DB::table('users')->where('id', $user)->lockForUpdate()->first();
            abort_if(! $target, 404);
            $before = $this->profile($target);
            abort_unless(hash_equals($before['version'], $fields['version']), 409, 'Access changed; reload before saving.');
            $hasPermanentAdmin = $fields['status'] === 'active' && collect($assignments)->contains(fn ($a) => $a['role'] === 'admin' && $a['starts_at'] === null && $a['expires_at'] === null);
            if (! $hasPermanentAdmin && in_array('admin', EmployeeRoles::forUser($target), true) && $target->status === 'active') {
                $other = DB::table('users as u')->where('u.id', '!=', $user)->where('u.status', 'active')->where(fn ($q) => $q
                    ->where(fn ($q) => $q->where('u.role', 'admin')->where('u.branch_grants_scoped', false))
                    ->orWhereExists(fn ($q) => $q->selectRaw('1')->from('user_roles as ur')->whereColumn('ur.user_id', 'u.id')->where('ur.role', 'admin')->whereNull('ur.starts_at')->whereNull('ur.expires_at')))->exists();
                abort_unless($other, 409, 'At least one permanent active administrator must remain.');
            }
            $previous = DB::table('workspace_branch_grants')->where('user_id', $user)->get()
                ->keyBy(fn ($row) => $row->role.'|'.$row->branch_id);
            $previousAdmin = DB::table('user_roles')->where('user_id', $user)->where('role', 'admin')->first();
            DB::table('workspace_branch_grants')->where('user_id', $user)->delete();
            DB::table('user_roles')->where('user_id', $user)->delete();
            foreach ($assignments as $assignment) {
                $metadata = ['starts_at' => $assignment['starts_at'], 'expires_at' => $assignment['expires_at'], 'assigned_by' => $actor['id'], 'assigned_at' => now()];
                $existing = $assignment['role'] === 'admin' ? $previousAdmin : $previous->get($assignment['role'].'|'.$assignment['branch_id']);
                if ($existing && $existing->starts_at === $assignment['starts_at'] && $existing->expires_at === $assignment['expires_at']) {
                    // Editing another role must not rewrite who originally granted this unchanged assignment.
                    $metadata['assigned_by'] = $existing->assigned_by;
                    $metadata['assigned_at'] = $existing->assigned_at;
                }
                if ($assignment['role'] === 'admin') {
                    DB::table('user_roles')->insert(['user_id' => $user, 'role' => 'admin'] + $metadata);
                } else {
                    DB::table('workspace_branch_grants')->insert(['user_id' => $user, 'role' => $assignment['role'], 'branch_id' => $assignment['branch_id']] + $metadata);
                    DB::table('user_roles')->insertOrIgnore(['user_id' => $user, 'role' => $assignment['role']]);
                }
            }
            DB::table('user_branches')->where('user_id', $user)->delete();
            foreach (array_unique(array_filter(array_column($assignments, 'branch_id'))) as $branch) {
                DB::table('user_branches')->insert(['user_id' => $user, 'branch_id' => $branch]);
            }
            DB::table('users')->where('id', $user)->update(['status' => $fields['status'], 'branch_grants_scoped' => true, 'updated_at' => now()]);
            $after = $this->profile($this->user($user));
            AccessAudit::record($actor['id'], (int) $user, 'staff.access_replaced', ['before' => $before, 'after' => $after]);

            return $after;
        }, 5);

        return response()->json(['data' => $result]);
    }

    public function audit(Request $request, string $user)
    {
        RestaurantAccess::Personnel->authorizeAccount($request->attributes->get('dineflow_account'));
        $this->user($user);
        $fields = $request->validate(['page' => ['integer', 'min:1', 'max:10000']]);
        $page = DB::table('access_audit_events as a')->join('users as actor', 'actor.id', '=', 'a.actor_id')->where('a.subject_id', $user)
            ->orderByDesc('a.id')->paginate(20, ['a.id', 'a.event', 'a.changes', 'a.created_at', 'actor.name as actor_name'], page: $fields['page'] ?? 1);

        return response()->json(['data' => $page->items(), 'meta' => ['last_page' => $page->lastPage()]]);
    }
}
