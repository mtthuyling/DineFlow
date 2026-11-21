<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AccountRoleMatrixTest extends TestCase
{
    use RefreshDatabase;

    public static function roles(): array
    {
        return [
            'staff' => ['staff', true, 200, 403, 403],
            'kitchen' => ['kitchen', true, 403, 403, 403],
            'manager' => ['manager', true, 200, 403, 403],
            'admin' => ['admin', false, 200, 200, 201],
            'customer' => ['customer', false, 403, 403, 403],
        ];
    }

    #[DataProvider('roles')]
    public function test_verified_uid_is_mapped_to_database_permissions(
        string $role, bool $assigned, int $ownBranch, int $otherBranch, int $createTable,
    ): void {
        foreach (['test-branch', 'other-branch'] as $branch) {
            DB::table('branches')->insert([
                'id' => $branch, 'name' => $branch, 'address' => '', 'phone' => '', 'open_hours' => '',
            ]);
        }
        $identity = ['uid' => 'matrix-'.$role, 'email' => 'account@example.test', 'name' => 'Test Account'];
        $id = DB::table('users')->insertGetId([
            'firebase_uid' => $identity['uid'], 'name' => $identity['name'], 'email' => $identity['email'],
            'role' => $role,
        ]);
        if ($assigned) {
            DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'test-branch']);
        }
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')
            ->with('matrix-test-token')->andReturn($identity);
        $this->withToken('matrix-test-token');

        $this->getJson('/api/v1/auth/me?role=admin&branch_id=other-branch')
            ->assertOk()->assertJsonPath('data.id', $id)
            ->assertJsonPath('data.role', match ($role) {
                'customer' => null, 'manager' => 'staff', default => $role
            })
            ->assertJsonPath('data.branch_ids', $assigned ? ['test-branch'] : []);
        $this->getJson('/api/v1/branches/test-branch/tables')->assertStatus($ownBranch);
        $this->getJson('/api/v1/branches/other-branch/tables')->assertStatus($otherBranch);
        $this->postJson('/api/v1/branches/test-branch/tables', ['name' => 'Test table', 'capacity' => 4])
            ->assertStatus($createTable);

        DB::table('users')->where('id', $id)->update(['status' => 'locked']);
        $this->getJson('/api/v1/auth/me')->assertForbidden();
        $this->getJson('/api/v1/branches/test-branch/tables')->assertForbidden();
    }

    public function test_account_me_returns_multiple_roles(): void
    {
        DB::table('users')->insert([
            'firebase_uid' => 'multi-role-test',
            'name' => 'Multi Role',
            'email' => 'multi@example.test',
            'role' => 'admin',
            'status' => 'active',
        ]);

        $userId = DB::table('users')
            ->where('firebase_uid', 'multi-role-test')
            ->value('id');

        DB::table('user_roles')->insert([
            ['user_id' => $userId, 'role' => 'staff'],
            ['user_id' => $userId, 'role' => 'kitchen'],
        ]);

        $this->mock(FirebaseTokenVerifier::class)
            ->shouldReceive('verify')
            ->with('multi-role-token')
            ->andReturn([
                'uid' => 'multi-role-test',
                'email' => 'multi@example.test',
                'name' => 'Multi Role',
            ]);

        $this->withToken('multi-role-token')
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.role', 'admin')
            ->assertJsonPath('data.active_role', 'admin')
            ->assertJsonPath('data.roles', [
                'admin',
                'staff',
                'kitchen',
            ]);
    }

    public function test_staff_with_kitchen_role_can_access_kitchen(): void
    {
        // Tạo chi nhánh kiểm thử.
        DB::table('branches')->insert([
            'id' => 'test-branch',
            'name' => 'Test Branch',
            'address' => '',
            'phone' => '',
            'open_hours' => '',
        ]);

        // Tạo tài khoản có vai trò chính Staff.
        $userId = DB::table('users')->insertGetId([
            'firebase_uid' => 'staff-kitchen-test',
            'name' => 'Staff Kitchen',
            'email' => 'staff-kitchen@example.test',
            'role' => 'staff',
            'status' => 'active',
        ]);

        // Cấp thêm vai trò Kitchen.
        DB::table('user_roles')->insert([
            'user_id' => $userId,
            'role' => 'kitchen',
        ]);

        // Gán tài khoản vào chi nhánh.
        DB::table('user_branches')->insert([
            'user_id' => $userId,
            'branch_id' => 'test-branch',
        ]);

        // Giả lập Firebase xác thực thành công.
        $this->mock(FirebaseTokenVerifier::class)
            ->shouldReceive('verify')
            ->andReturn([
                'uid' => 'staff-kitchen-test',
                'email' => 'staff-kitchen@example.test',
                'name' => 'Staff Kitchen',
            ]);

        $this->withToken('test-token')
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.roles', ['staff', 'kitchen']);

        // Staff là mặc định; Kitchen chỉ được mở sau khi chọn header.
        $this->getJson('/api/v1/branches/test-branch/kitchen/orders')
            ->assertForbidden();
        $this->getJson('/api/v1/branches/test-branch/kitchen/orders', ['X-DineFlow-Role' => 'kitchen'])
            ->assertOk();
        $this->getJson('/api/v1/admin/branches', ['X-DineFlow-Role' => 'kitchen'])->assertForbidden();
        $this->getJson('/api/v1/auth/me', ['X-DineFlow-Role' => 'admin'])
            ->assertForbidden()->assertJsonPath('code', 'role_not_granted');
    }

    public function test_six_assigned_roles_are_evaluated_one_at_a_time(): void
    {
        foreach (['test-branch', 'other-branch'] as $branch) {
            DB::table('branches')->insert([
                'id' => $branch, 'name' => $branch, 'address' => '', 'phone' => '', 'open_hours' => '',
            ]);
        }
        $id = DB::table('users')->insertGetId([
            'firebase_uid' => 'six-roles', 'name' => 'Six Roles', 'email' => 'six@example.test',
            'role' => 'staff', 'status' => 'active',
        ]);
        foreach (['customer', 'cashier', 'kitchen', 'manager', 'admin'] as $role) {
            DB::table('user_roles')->insert(['user_id' => $id, 'role' => $role]);
        }
        DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'test-branch']);
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')->with('mock-six-roles')
            ->andReturn(['uid' => 'six-roles', 'email' => 'six@example.test', 'name' => 'Six Roles']);
        $this->getJson('/api/v1/auth/me', ['X-DineFlow-Role' => 'admin'])->assertUnauthorized();
        $this->withToken('mock-six-roles');
        $this->getJson('/api/v1/auth/me')
            ->assertOk()->assertJsonPath('data.active_role', 'staff')
            ->assertJsonPath('data.roles', ['admin', 'staff', 'kitchen']);
        foreach (['staff', 'kitchen', 'admin'] as $role) {
            $this->getJson('/api/v1/auth/me', ['X-DineFlow-Role' => $role])
                ->assertOk()->assertJsonPath('data.role', 'staff')->assertJsonPath('data.active_role', $role);
        }
        foreach (['', 'admin,kitchen', 'Kitchen', 'super_admin', 'customer', 'manager', 'cashier'] as $invalid) {
            $this->getJson('/api/v1/auth/me', ['X-DineFlow-Role' => $invalid])
                ->assertForbidden()->assertJsonPath('code', 'role_not_granted');
        }

        $admin = ['X-DineFlow-Role' => 'admin'];
        $kitchen = ['X-DineFlow-Role' => 'kitchen'];
        $staff = ['X-DineFlow-Role' => 'staff'];
        $cashier = ['X-DineFlow-Role' => 'cashier'];
        $own = '/api/v1/branches/test-branch';
        $other = '/api/v1/branches/other-branch';
        $this->getJson('/api/v1/admin/branches', $admin)->assertOk();
        $this->getJson("$other/tables", $admin)->assertOk();
        $this->getJson('/api/v1/admin/branches', $kitchen)->assertForbidden();
        $this->patchJson('/api/v1/admin/staff/'.$id, ['status' => 'locked'], $staff)->assertForbidden();
        $this->getJson('/api/v1/admin/branches')->assertForbidden();
        $this->getJson("$own/kitchen/orders", $kitchen)->assertOk();
        $this->getJson("$other/kitchen/orders", $kitchen)->assertForbidden();
        $this->getJson("$own/kitchen/orders", $staff)->assertForbidden();

        $table = $this->postJson("$own/tables", ['name' => 'Table 1', 'capacity' => 4], $admin)->assertCreated()->json('data.id');
        $session = $this->postJson("$own/tables/$table/sessions", [], $staff)->assertCreated()->json('data.id');
        $order = (string) Str::ulid();
        DB::table('orders')->insert([
            'id' => $order, 'table_session_id' => $session, 'branch_id' => 'test-branch', 'table_name' => 'Table 1',
            'status' => 'served', 'total' => 45000, 'idempotency_key' => str_repeat('1', 32), 'request_hash' => str_repeat('2', 64),
        ]);
        $this->postJson("$own/orders/$order/payment", ['method' => 'cash'], $kitchen)->assertForbidden();
        $this->postJson("$other/orders/$order/payment", ['method' => 'cash'], $cashier)->assertForbidden();
        $this->getJson("$own/orders/awaiting-payment", $staff)->assertOk()->assertJsonPath('data.0.id', $order);
        $this->postJson("$own/orders/$order/payment", ['method' => 'cash'], $staff)->assertOk()->assertJsonPath('data.status', 'paid');
        $preparing = (string) Str::ulid();
        DB::table('orders')->insert([
            'id' => $preparing, 'table_session_id' => $session, 'branch_id' => 'test-branch', 'table_name' => 'Table 1',
            'status' => 'preparing', 'total' => 45000, 'idempotency_key' => str_repeat('3', 32), 'request_hash' => str_repeat('4', 64),
        ]);
        $this->postJson("$own/orders/$preparing/cancel", [], $staff)->assertConflict();
        $this->postJson("$own/orders/$preparing/cancel", [], $admin)->assertOk()->assertJsonPath('data.status', 'cancelled');

        DB::table('user_roles')->where('user_id', $id)->whereIn('role', ['kitchen', 'admin'])->delete();
        $this->getJson("$own/kitchen/orders", $kitchen)->assertForbidden()->assertJsonPath('code', 'role_not_granted');
        DB::table('user_branches')->where('user_id', $id)->delete();
        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.branch_ids', []);
        $this->getJson("$own/tables", $staff)->assertForbidden()->assertJsonPath('code', 'branch_unassigned');
        $this->getJson("$own/tables", $admin)->assertForbidden();
        DB::table('users')->where('id', $id)->update(['status' => 'locked']);
        $this->getJson('/api/v1/admin/branches', $admin)->assertForbidden()->assertJsonPath('code', 'account_locked');
    }
}
