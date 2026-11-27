<?php

namespace Tests\Feature;

use App\Auth\EmployeeRoles;
use App\Auth\FirebaseTokenVerifier;
use Database\Seeders\DemoMenuSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ManagerWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_manager_operates_only_assigned_branch_without_global_administration(): void
    {
        $this->seed(DemoMenuSeeder::class);
        DB::table('branches')->insert(['id' => 'other', 'name' => 'Other', 'address' => '', 'phone' => '', 'open_hours' => '']);
        $id = $this->manager();
        DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'demo-q1']);
        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.roles', ['manager'])
            ->assertJsonPath('data.active_role', 'manager')->assertJsonPath('data.role_branch_ids.manager', ['demo-q1']);
        foreach (['demo-q1' => 200, 'other' => 403] as $branch => $status) {
            foreach (["branches/$branch/tables", "branches/$branch/orders", "branches/$branch/kitchen/orders",
                "branches/$branch/kitchen/availability", "branches/$branch/service-desk", "admin/branches/$branch/orders",
                "admin/branches/$branch/reports/revenue?from=2026-11-27&to=2026-11-27"] as $path) {
                $this->getJson('/api/v1/'.$path)->assertStatus($status);
            }
            $this->postJson("/api/v1/branches/$branch/tables", ['name' => 'Manager table', 'capacity' => 4])
                ->assertStatus($branch === 'demo-q1' ? 201 : 403);
        }
        $this->patchJson('/api/v1/branches/demo-q1/kitchen/availability/demo-tra-dao', ['is_available' => false])->assertOk();
        $this->getJson('/api/v1/menu-items/demo-tra-dao?branch_id=demo-q1')->assertNotFound();
        foreach (['admin', 'staff', 'kitchen'] as $role) {
            $this->getJson('/api/v1/auth/me', ['X-DineFlow-Role' => $role])->assertForbidden()->assertJsonPath('code', 'role_not_granted');
        }
        foreach (['admin/branches', 'admin/branches/demo-q1/staff', 'admin/registrations'] as $path) {
            $this->getJson('/api/v1/'.$path)->assertForbidden();
        }
        $this->patchJson('/api/v1/admin/menu-items/demo-tra-dao', ['price' => 1])->assertForbidden();
        DB::table('user_branches')->where('user_id', $id)->delete();
        $this->getJson('/api/v1/branches/demo-q1/tables')->assertForbidden()->assertJsonPath('code', 'branch_unassigned');
        DB::table('users')->where('id', $id)->update(['status' => 'locked']);
        $this->getJson('/api/v1/auth/me')->assertForbidden();
    }

    public function test_migration_preserves_legacy_scoped_manager_grants_without_resurrecting_revoked_access(): void
    {
        $this->seed(DemoMenuSeeder::class);
        $id = $this->manager();
        $staff = DB::table('users')->insertGetId(['firebase_uid' => 'ordinary-staff', 'name' => 'Staff', 'email' => 'staff@example.test', 'role' => 'staff']);
        DB::table('users')->where('id', $id)->update(['branch_grants_scoped' => true]);
        foreach ([$id, $staff] as $user) {
            DB::table('workspace_branch_grants')->insert(['user_id' => $user, 'role' => 'staff', 'branch_id' => 'demo-q1']);
        }
        $migration = require database_path('migrations/2026_11_27_000001_preserve_manager_workspace_grants.php');
        $migration->up();
        $migration->up(); // Re-running the data migration cannot duplicate grants.
        $this->assertDatabaseCount('workspace_branch_grants', 3);
        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.role_branch_ids.manager', ['demo-q1']);
        DB::table('workspace_branch_grants')->where('user_id', $id)->where('role', 'manager')->delete();
        $user = DB::table('users')->where('id', $id)->first();
        $this->assertSame(['manager' => []], EmployeeRoles::scopes($user));
        $this->getJson('/api/v1/branches/demo-q1/tables')->assertForbidden()->assertJsonPath('code', 'branch_unassigned');
    }

    private function manager(): int
    {
        $id = DB::table('users')->insertGetId(['firebase_uid' => 'manager-test', 'name' => 'Manager', 'email' => 'manager@example.test', 'role' => 'manager']);
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')->with('manager-token')
            ->andReturn(['uid' => 'manager-test', 'name' => 'Manager', 'email' => 'manager@example.test']);
        $this->withToken('manager-token');

        return $id;
    }
}
