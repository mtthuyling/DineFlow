<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class StaffWorkspacePermissionsTest extends TestCase
{
    use RefreshDatabase;

    private int $cook;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['q1', 'q3'] as $branch) {
            DB::table('branches')->insert(['id' => $branch, 'name' => $branch, 'address' => '', 'phone' => '', 'open_hours' => '']);
        }
        $verifier = $this->mock(FirebaseTokenVerifier::class);
        foreach (['admin', 'kitchen', 'staff', 'manager'] as $role) {
            $id = DB::table('users')->insertGetId(['firebase_uid' => $role, 'email' => "$role@example.test", 'name' => $role, 'role' => $role]);
            DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'q1']);
            if ($role === 'kitchen') {
                $this->cook = $id;
            }
            $verifier->shouldReceive('verify')->with($role)->andReturn(['uid' => $role, 'email' => "$role@example.test", 'name' => $role]);
        }
    }

    public function test_admin_grants_and_revokes_support_without_relogin_or_replacing_primary_role(): void
    {
        $admin = ['Authorization' => 'Bearer admin'];
        $staff = ['Authorization' => 'Bearer kitchen', 'X-DineFlow-Role' => 'staff'];
        $cook = ['Authorization' => 'Bearer kitchen', 'X-DineFlow-Role' => 'kitchen'];
        $this->getJson('/api/v1/branches/q1/tables', $staff)->assertForbidden();
        $this->getJson($this->path(), $admin)->assertOk()->assertJsonPath('data.enabled_workspaces', ['kitchen']);
        $payload = ['roles' => ['staff', 'kitchen'], 'expected_roles' => ['kitchen']];
        $this->putJson($this->path(), $payload, $admin)->assertOk()->assertJsonPath('data.role', 'kitchen')
            ->assertJsonPath('data.enabled_workspaces', ['staff', 'kitchen']);
        $this->getJson('/api/v1/branches/q1/tables', $staff)->assertOk();
        $this->getJson('/api/v1/branches/q1/kitchen/orders', $cook)->assertOk();
        $this->getJson('/api/v1/branches/q3/tables', $staff)->assertForbidden();
        $this->getJson('/api/v1/auth/me', ['Authorization' => 'Bearer kitchen'])->assertOk()
            ->assertJsonPath('data.roles', ['kitchen', 'staff']);
        $people = $this->getJson('/api/v1/admin/branches/q1/staff', $admin)->assertOk()->json('data');
        $listed = collect($people)->firstWhere('id', $this->cook);
        $this->assertSame(['kitchen', 'staff'], $listed['branch_workspaces']);
        $this->putJson($this->path(), $payload, $admin)->assertOk(); // Safe retry after a lost response.
        $this->assertDatabaseCount('access_audit_events', 1);
        $this->putJson($this->path(), ['roles' => ['kitchen'], 'expected_roles' => ['staff', 'kitchen']], $admin)->assertOk();
        $this->getJson('/api/v1/branches/q1/tables', $staff)->assertForbidden()->assertJsonPath('code', 'role_not_granted');
        $this->getJson('/api/v1/branches/q1/kitchen/orders', $cook)->assertOk();
        $this->travel(1)->days();
        $this->getJson('/api/v1/auth/me', ['Authorization' => 'Bearer kitchen'])->assertOk()->assertJsonPath('data.roles', ['kitchen']);
        $this->assertDatabaseCount('access_audit_events', 2);
        $this->assertDatabaseHas('users', ['id' => $this->cook, 'role' => 'kitchen']);
        $this->assertDatabaseHas('access_audit_events', ['subject_id' => $this->cook, 'event' => 'staff.workspaces_changed']);
    }

    public function test_only_active_admin_can_edit_operational_roles_and_primary_access_is_preserved(): void
    {
        foreach (['kitchen', 'staff', 'manager'] as $role) {
            $headers = ['Authorization' => "Bearer $role"];
            $this->getJson($this->path(), $headers)->assertForbidden();
            $this->putJson($this->path(), ['roles' => ['staff']], $headers)->assertForbidden();
        }
        $admin = ['Authorization' => 'Bearer admin'];
        $this->putJson($this->path(), ['roles' => ['staff'], 'expected_roles' => ['kitchen']], $admin)->assertUnprocessable();
        foreach ([['admin'], ['manager'], ['staff', 'staff']] as $roles) {
            $this->putJson($this->path(), ['roles' => $roles, 'expected_roles' => ['kitchen']], $admin)->assertUnprocessable();
        }
        $this->putJson($this->path(), ['roles' => ['kitchen']], $admin)->assertUnprocessable();
        $this->getJson($this->path('q3'), $admin)->assertNotFound();
        $adminId = DB::table('users')->where('role', 'admin')->value('id');
        $this->putJson("/api/v1/admin/branches/q1/staff/$adminId/workspaces", ['roles' => [], 'expected_roles' => []], $admin)->assertNotFound();
        $this->getJson($this->path(), ['Authorization' => 'Bearer admin', 'X-DineFlow-Role' => 'staff'])->assertForbidden();
        $this->assertDatabaseMissing('user_roles', ['user_id' => $this->cook, 'role' => 'admin']);
        $this->assertDatabaseCount('access_audit_events', 0);
    }

    public function test_branch_specific_revoke_keeps_support_in_other_branch_and_legacy_kitchen_scopes(): void
    {
        DB::table('user_branches')->insert(['user_id' => $this->cook, 'branch_id' => 'q3']);
        $admin = ['Authorization' => 'Bearer admin'];
        $grant = ['roles' => ['staff', 'kitchen'], 'expected_roles' => ['kitchen']];
        $this->putJson($this->path(), $grant, $admin)->assertOk();
        $this->putJson($this->path('q3'), $grant, $admin)->assertOk();
        $this->putJson($this->path(), ['roles' => ['kitchen'], 'expected_roles' => ['staff', 'kitchen']], $admin)->assertOk();
        $staff = ['Authorization' => 'Bearer kitchen', 'X-DineFlow-Role' => 'staff'];
        $this->getJson('/api/v1/branches/q1/tables', $staff)->assertForbidden();
        $this->getJson('/api/v1/branches/q3/tables', $staff)->assertOk();
        $this->getJson('/api/v1/auth/me', ['Authorization' => 'Bearer kitchen'])->assertOk()
            ->assertJsonPath('data.role_branch_ids.kitchen', ['q1', 'q3'])
            ->assertJsonPath('data.role_branch_ids.staff', ['q3']);
        $this->assertDatabaseHas('user_branches', ['user_id' => $this->cook, 'branch_id' => 'q1']);
    }

    public function test_concurrent_admin_edit_cannot_silently_overwrite_new_permissions(): void
    {
        $admin = ['Authorization' => 'Bearer admin'];
        $this->putJson($this->path(), ['roles' => ['staff', 'kitchen'], 'expected_roles' => ['kitchen']], $admin)->assertOk();
        $this->putJson($this->path(), ['roles' => ['kitchen'], 'expected_roles' => ['kitchen']], $admin)->assertConflict();
        $this->getJson($this->path(), $admin)->assertOk()->assertJsonPath('data.enabled_workspaces', ['staff', 'kitchen']);
        $this->assertDatabaseCount('access_audit_events', 1);
    }

    public function test_granting_support_does_not_activate_dormant_legacy_alias_grants_in_other_branches(): void
    {
        DB::table('users')->where('id', $this->cook)->update(['role' => 'manager', 'branch_grants_scoped' => true]);
        DB::table('user_branches')->insert(['user_id' => $this->cook, 'branch_id' => 'q3']);
        foreach (['q1', 'q3'] as $branch) {
            foreach (['manager', 'staff'] as $role) {
                DB::table('workspace_branch_grants')->insert(['user_id' => $this->cook, 'branch_id' => $branch, 'role' => $role]);
            }
        }
        $this->putJson($this->path(), ['roles' => ['manager', 'staff'], 'expected_roles' => ['manager']], ['Authorization' => 'Bearer admin'])
            ->assertOk()->assertJsonPath('data.role_branch_ids.staff', ['q1']);
        $headers = ['Authorization' => 'Bearer kitchen', 'X-DineFlow-Role' => 'staff'];
        $this->getJson('/api/v1/branches/q1/tables', $headers)->assertOk();
        $this->getJson('/api/v1/branches/q3/tables', $headers)->assertForbidden();
        $this->assertDatabaseHas('workspace_branch_grants', ['user_id' => $this->cook, 'role' => 'manager', 'branch_id' => 'q3']);
    }

    private function path(string $branch = 'q1'): string
    {
        return "/api/v1/admin/branches/$branch/staff/{$this->cook}/workspaces";
    }
}
