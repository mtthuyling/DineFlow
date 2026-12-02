<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_uses_real_branch_rows_and_scoped_permissions(): void
    {
        foreach (['q1', 'q3'] as $branch) {
            DB::table('branches')->insert(['id' => $branch, 'name' => $branch, 'address' => '', 'phone' => '', 'open_hours' => '']);
        }
        $verifier = $this->mock(FirebaseTokenVerifier::class);
        foreach (['admin', 'staff', 'manager'] as $role) {
            $id = DB::table('users')->insertGetId(['firebase_uid' => $role, 'name' => $role, 'email' => "$role@fixture.example", 'role' => $role]);
            DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'q1']);
            $verifier->shouldReceive('verify')->with($role)->andReturn(['uid' => $role, 'name' => $role, 'email' => "$role@fixture.example"]);
        }
        foreach (['q1', 'q1', 'q3'] as $branch) {
            DB::table('dining_tables')->insert(['id' => (string) Str::ulid(), 'branch_id' => $branch, 'name' => (string) Str::ulid(), 'capacity' => 4, 'active' => true]);
        }
        $this->getJson('/api/v1/admin/branches/q1/dashboard')->assertUnauthorized();
        $this->getJson('/api/v1/admin/branches/q1/dashboard', ['Authorization' => 'Bearer admin'])
            ->assertOk()->assertJsonPath('data.tables_available', 2)->assertJsonPath('data.tables_serving', 0)
            ->assertJsonPath('data.order_count', 0)->assertJsonPath('data.net_revenue', 0)->assertJsonCount(7, 'data.daily_net')
            ->assertJsonCount(0, 'data.recent_orders')->assertJsonPath('data.active_staff', 3);
        $this->getJson('/api/v1/admin/branches/q1/dashboard', ['Authorization' => 'Bearer staff'])->assertForbidden();
        $this->getJson('/api/v1/admin/branches/q1/dashboard', ['Authorization' => 'Bearer manager'])->assertOk();
        $this->getJson('/api/v1/admin/branches/q3/dashboard', ['Authorization' => 'Bearer manager'])->assertForbidden();
        $this->getJson('/api/v1/admin/branches/q3/dashboard', ['Authorization' => 'Bearer admin'])->assertOk()->assertJsonPath('data.tables_available', 1);
    }
}
