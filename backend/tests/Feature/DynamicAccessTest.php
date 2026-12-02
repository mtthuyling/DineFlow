<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DynamicAccessTest extends TestCase
{
    use RefreshDatabase;

    private int $admin;

    private int $staff;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['q1', 'q3'] as $branch) {
            DB::table('branches')->insert(['id' => $branch, 'name' => $branch, 'address' => '', 'phone' => '', 'open_hours' => '']);
        }
        $verifier = $this->mock(FirebaseTokenVerifier::class);
        foreach (['admin', 'staff'] as $role) {
            $id = DB::table('users')->insertGetId(['firebase_uid' => $role, 'name' => $role, 'email' => "$role@test.example", 'role' => $role]);
            $this->$role = $id;
            if ($role === 'staff') {
                DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'q1']);
            }
            $verifier->shouldReceive('verify')->with($role)->andReturn(['uid' => $role, 'name' => $role, 'email' => "$role@test.example"]);
        }
    }

    private function payload(int $id, array $grants, string $status = 'active'): array
    {
        $profile = $this->getJson("/api/v1/admin/personnel/$id/access", ['Authorization' => 'Bearer admin'])->assertOk()->json('data');

        return ['version' => $profile['version'], 'status' => $status, 'grants' => $grants];
    }

    private function grant(string $role, string $mode = 'permanent', array $extra = []): array
    {
        return ['role' => $role, 'mode' => $mode, 'branch_ids' => $role === 'admin' ? [] : ['q1']] + $extra;
    }

    public function test_timed_support_expires_at_the_server_boundary_and_preserves_original_scope(): void
    {
        $this->travelTo(now()->startOfDay()->addHours(8));
        $start = now()->addHour()->toIso8601String();
        $end = now()->addHours(2)->toIso8601String();
        $url = "/api/v1/admin/personnel/{$this->staff}/access";
        $payload = $this->payload($this->staff, [$this->grant('staff'), $this->grant('kitchen', 'custom', ['starts_at' => $start, 'expires_at' => $end])]);
        $this->putJson($url, $payload, ['Authorization' => 'Bearer admin'])->assertOk();
        $kitchen = ['Authorization' => 'Bearer staff', 'X-DineFlow-Role' => 'kitchen'];
        $this->getJson('/api/v1/branches/q1/kitchen/orders', $kitchen)->assertForbidden();
        $this->travelTo(CarbonImmutable::parse($start));
        $this->getJson('/api/v1/branches/q1/kitchen/orders', $kitchen)->assertOk();
        $this->getJson('/api/v1/branches/q3/kitchen/orders', $kitchen)->assertForbidden();
        $this->travelTo(CarbonImmutable::parse($end));
        $this->getJson('/api/v1/branches/q1/kitchen/orders', $kitchen)->assertForbidden();
        $this->getJson('/api/v1/branches/q1/tables', ['Authorization' => 'Bearer staff', 'X-DineFlow-Role' => 'staff'])->assertOk();
        $this->getJson("/api/v1/admin/personnel/{$this->staff}/audit", ['Authorization' => 'Bearer admin'])->assertOk()->assertJsonPath('data.0.event', 'staff.access_replaced');
        $this->assertDatabaseHas('workspace_branch_grants', ['user_id' => $this->staff, 'role' => 'kitchen', 'assigned_by' => $this->admin]);
    }

    public function test_admin_does_not_implicitly_receive_operations_and_last_admin_is_protected(): void
    {
        $headers = ['Authorization' => 'Bearer admin'];
        $this->getJson('/api/v1/auth/me', $headers)->assertOk()->assertJsonPath('data.roles', ['admin']);
        $this->getJson('/api/v1/branches/q1/kitchen/orders', $headers)->assertForbidden();
        $this->getJson('/api/v1/auth/me', $headers + ['X-DineFlow-Role' => 'staff'])->assertForbidden();
        $payload = $this->payload($this->admin, [], 'locked');
        $this->putJson("/api/v1/admin/personnel/{$this->admin}/access", $payload, $headers)->assertConflict();
        $payload = $this->payload($this->admin, [$this->grant('admin', 'today')]);
        $this->putJson("/api/v1/admin/personnel/{$this->admin}/access", $payload, $headers)->assertConflict();
        $payload = $this->payload($this->admin, [$this->grant('admin'), $this->grant('kitchen')]);
        $this->putJson("/api/v1/admin/personnel/{$this->admin}/access", $payload, $headers)->assertOk();
        $this->getJson('/api/v1/branches/q1/kitchen/orders', $headers + ['X-DineFlow-Role' => 'kitchen'])->assertOk();
        $this->getJson('/api/v1/admin/personnel', $headers + ['X-DineFlow-Role' => 'kitchen'])->assertForbidden();
    }

    public function test_revoke_all_and_lock_take_effect_without_relogin_and_user_cannot_grant_admin(): void
    {
        $url = "/api/v1/admin/personnel/{$this->staff}/access";
        $payload = $this->payload($this->staff, [$this->grant('admin')]);
        $this->putJson($url, $payload, ['Authorization' => 'Bearer staff'])->assertForbidden();
        $payload = $this->payload($this->staff, []);
        $this->putJson($url, $payload, ['Authorization' => 'Bearer admin'])->assertOk()->assertJsonPath('data.effective_roles', []);
        $this->getJson('/api/v1/auth/me', ['Authorization' => 'Bearer staff'])->assertOk()->assertJsonPath('data.roles', []);
        $this->getJson('/api/v1/branches/q1/tables', ['Authorization' => 'Bearer staff', 'X-DineFlow-Role' => 'staff'])->assertForbidden();
        $payload = $this->payload($this->staff, [$this->grant('staff')], 'locked');
        $this->putJson($url, $payload, ['Authorization' => 'Bearer admin'])->assertOk();
        $this->getJson('/api/v1/auth/me', ['Authorization' => 'Bearer staff'])->assertForbidden()->assertJsonPath('code', 'account_locked');
    }

    public function test_stale_edits_are_rejected_and_today_uses_vietnam_business_day(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-01T18:00:00Z'));
        $url = "/api/v1/admin/personnel/{$this->staff}/access";
        $payload = $this->payload($this->staff, [$this->grant('staff'), $this->grant('kitchen', 'today')]);
        $this->putJson($url, $payload, ['Authorization' => 'Bearer admin'])->assertOk();
        $this->assertDatabaseHas('workspace_branch_grants', ['user_id' => $this->staff, 'role' => 'kitchen', 'starts_at' => '2026-12-01 17:00:00', 'expires_at' => '2026-12-02 17:00:00']);
        $this->putJson($url, $payload, ['Authorization' => 'Bearer admin'])->assertConflict();
    }

    public function test_unchanged_roles_keep_original_assignment_metadata_when_support_is_added(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-12-02T01:00:00Z'));
        $url = "/api/v1/admin/personnel/{$this->staff}/access";
        $headers = ['Authorization' => 'Bearer admin'];
        $this->putJson($url, $this->payload($this->staff, [$this->grant('staff')]), $headers)->assertOk();
        $this->travelTo(now()->addHour());
        $this->putJson($url, $this->payload($this->staff, [$this->grant('staff'), $this->grant('kitchen')]), $headers)->assertOk();
        $this->assertDatabaseHas('workspace_branch_grants', ['user_id' => $this->staff, 'role' => 'staff', 'assigned_by' => $this->admin, 'assigned_at' => '2026-12-02 01:00:00']);
        $this->assertDatabaseHas('workspace_branch_grants', ['user_id' => $this->staff, 'role' => 'kitchen', 'assigned_by' => $this->admin, 'assigned_at' => '2026-12-02 02:00:00']);
    }
}
