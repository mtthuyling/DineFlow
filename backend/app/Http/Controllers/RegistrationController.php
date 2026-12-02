<?php

namespace App\Http\Controllers;

use App\Auth\AccessAudit;
use App\Auth\EmployeeRoles;
use App\Auth\RestaurantAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class RegistrationController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $identity = $request->attributes->get('firebase_identity');
        $user = DB::table('users')->where('firebase_uid', $identity['uid'])->first();
        abort_if($user !== null && $user->status !== 'active', 403);

        return $this->data($user === null ? [] : DB::table('workspace_applications')
            ->where('user_id', $user->id)->orderByDesc('id')->get()->all());
    }

    public function store(Request $request): JsonResponse
    {
        $fields = $request->validate([
            'requested_role' => ['sometimes', Rule::in(['staff', 'kitchen'])],
            'branch_id' => ['required_with:requested_role', Rule::prohibitedIf(! $request->filled('requested_role')),
                'string', 'max:50', Rule::exists('branches', 'id')],
        ]);
        $identity = $request->attributes->get('firebase_identity');
        $result = DB::transaction(function () use ($identity, $fields): array {
            // Đăng ký chỉ cấp Customer. Quyền nhân sự phải qua Admin duyệt.
            DB::table('users')->upsert([[
                'firebase_uid' => $identity['uid'], 'name' => mb_substr($identity['name'] ?: 'Thành viên', 0, 150),
                'email' => mb_substr($identity['email'], 0, 254), 'role' => null, 'status' => 'active',
                'created_at' => now(), 'updated_at' => now(),
            ]], ['firebase_uid'], ['firebase_uid']);
            $user = DB::table('users')->where('firebase_uid', $identity['uid'])->lockForUpdate()->first();
            abort_unless($user->status === 'active', 403);
            if (! isset($fields['requested_role'])) {
                return ['status' => 'active', 'role' => EmployeeRoles::canonical($user->role)];
            }
            $granted = $user->role === $fields['requested_role'] || DB::table('user_roles')
                ->where('user_id', $user->id)->where('role', $fields['requested_role'])->exists();
            abort_if($granted && in_array($fields['branch_id'], EmployeeRoles::scopes($user)[$fields['requested_role']] ?? [], true), 409, 'Workspace is already assigned.');
            $pending = DB::table('workspace_applications')->where('user_id', $user->id)->where('status', 'pending')->first();
            if ($pending !== null) {
                abort_unless($pending->requested_role === $fields['requested_role'] && $pending->branch_id === $fields['branch_id'],
                    409, 'A registration is already awaiting review.');

                return (array) $pending;
            }
            $id = DB::table('workspace_applications')->insertGetId($fields + [
                'user_id' => $user->id, 'status' => 'pending', 'created_at' => now(), 'updated_at' => now(),
            ]);

            return (array) DB::table('workspace_applications')->find($id);
        }, 5);

        return $this->data($result);
    }

    public function index(Request $request): JsonResponse
    {
        RestaurantAccess::Personnel->authorizeAccount($request->attributes->get('dineflow_account'));
        $filters = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $page = DB::table('workspace_applications as applications')->join('users', 'users.id', '=', 'applications.user_id')
            ->join('branches', 'branches.id', '=', 'applications.branch_id')->where('applications.status', 'pending')
            ->orderBy('applications.id')->paginate(30, [
                'applications.id', 'users.name', 'users.email', 'applications.requested_role',
                'applications.branch_id', 'branches.name as branch_name', 'applications.status', 'applications.created_at',
            ], page: $filters['page'] ?? 1);

        return $this->data($page->items(), ['last_page' => $page->lastPage()]);
    }

    public function review(Request $request, string $application): JsonResponse
    {
        $actor = $request->attributes->get('dineflow_account');
        RestaurantAccess::Personnel->authorizeAccount($actor);
        $decision = $request->validate(['decision' => ['required', Rule::in(['approved', 'rejected'])]])['decision'];
        $snapshot = DB::table('workspace_applications')->find($application);
        abort_if($snapshot === null, 404);
        $result = DB::transaction(function () use ($snapshot, $application, $actor, $decision): object {
            // Cùng thứ tự khóa với đăng ký để tuần tự hóa gửi lại và duyệt đồng thời.
            $user = DB::table('users')->where('id', $snapshot->user_id)->lockForUpdate()->first();
            $row = DB::table('workspace_applications')->where('id', $application)->lockForUpdate()->first();
            abort_if($row === null, 404);
            if ($row->status !== 'pending') {
                abort_unless($row->status === $decision, 409, 'Registration was already reviewed.');

                return $row;
            }
            abort_unless($user !== null && $user->status === 'active', 409, 'Account is locked.');
            if ($decision === 'approved') {
                abort_unless(in_array($row->requested_role, ['staff', 'kitchen'], true), 422);
                EmployeeRoles::scopeLegacyGrants($user);
                DB::table('workspace_branch_grants')->upsert([['user_id' => $user->id, 'role' => $row->requested_role, 'branch_id' => $row->branch_id,
                    'starts_at' => null, 'expires_at' => null, 'assigned_by' => $actor['id'], 'assigned_at' => now()]],
                    ['user_id', 'role', 'branch_id'], ['starts_at', 'expires_at', 'assigned_by', 'assigned_at']);
                DB::table('user_roles')->insertOrIgnore(['user_id' => $user->id, 'role' => $row->requested_role, 'assigned_by' => $actor['id'], 'assigned_at' => now()]);
                DB::table('user_branches')->insertOrIgnore(['user_id' => $user->id, 'branch_id' => $row->branch_id]);
            }
            DB::table('workspace_applications')->where('id', $application)->update([
                'status' => $decision, 'reviewed_by' => $actor['id'], 'reviewed_at' => now(), 'updated_at' => now(),
            ]);

            AccessAudit::record($actor['id'], $user->id, 'staff.application_reviewed', [
                'application_id' => $row->id, 'decision' => $decision,
                'role' => $row->requested_role, 'branch_id' => $row->branch_id,
            ]);

            return DB::table('workspace_applications')->find($application);
        }, 5);

        return $this->data($result);
    }

    private function data(object|array $data, ?array $meta = null): JsonResponse
    {
        $body = ['data' => $data];
        if ($meta !== null) {
            $body['meta'] = $meta;
        }

        return response()->json($body)->header('Cache-Control', 'no-store');
    }
}
