<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Database\Seeders\DemoMenuSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class RegistrationApprovalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DemoMenuSeeder::class);
        foreach (['admin', 'staff'] as $role) {
            $id = DB::table('users')->insertGetId([
                'firebase_uid' => 'approval-'.$role, 'name' => $role, 'email' => $role.'@example.test',
                'role' => $role, 'status' => 'active',
            ]);
            DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'demo-q1']);
        }
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')->andReturnUsing(
            fn ($token) => ['uid' => 'approval-'.$token, 'email' => $token.'@example.test', 'name' => $token],
        );
    }

    public function test_staff_registration_waits_for_an_admin_and_retries_are_idempotent(): void
    {
        $request = ['requested_role' => 'kitchen', 'branch_id' => 'demo-q1'];
        $this->withToken('new')->postJson('/api/v1/auth/register', $request)->assertOk()->assertJsonPath('data.status', 'pending');
        $this->postJson('/api/v1/auth/register', $request)->assertOk();
        $this->assertDatabaseCount('workspace_applications', 1);
        $this->withHeader('X-DineFlow-Role', 'kitchen')->getJson('/api/v1/auth/me')->assertForbidden();
        $id = DB::table('workspace_applications')->value('id');
        $this->withToken('staff')->patchJson("/api/v1/admin/registrations/$id", ['decision' => 'approved'])->assertForbidden();
        $this->flushHeaders();
        $this->withToken('admin')->patchJson("/api/v1/admin/registrations/$id", ['decision' => 'approved'])->assertOk();
        $this->patchJson("/api/v1/admin/registrations/$id", ['decision' => 'approved'])->assertOk();
        $this->assertDatabaseCount('access_audit_events', 1);
        $this->assertDatabaseHas('access_audit_events', ['event' => 'staff.application_reviewed']);
        $this->flushHeaders();
        $this->withToken('new')->withHeader('X-DineFlow-Role', 'kitchen')->getJson('/api/v1/auth/me')
            ->assertOk()->assertJsonPath('data.role', 'kitchen')->assertJsonPath('data.active_role', 'kitchen')
            ->assertJsonPath('data.branch_ids', ['demo-q1']);
        $this->getJson('/api/v1/admin/registrations')->assertForbidden();
    }

    public function test_staff_lock_is_audited_once_without_credentials_or_contact_details(): void
    {
        $id = DB::table('users')->where('firebase_uid', 'approval-staff')->value('id');
        $admin = DB::table('users')->where('firebase_uid', 'approval-admin')->value('id');
        $url = '/api/v1/admin/staff/'.$id;
        $this->withToken('staff')->patchJson($url, ['status' => 'locked'])->assertForbidden();
        $this->withToken('admin')->patchJson($url, ['status' => 'locked'])->assertOk();
        $this->patchJson($url, ['status' => 'locked'])->assertOk();
        $this->assertDatabaseCount('access_audit_events', 1);
        $this->assertDatabaseHas('access_audit_events', [
            'actor_id' => $admin, 'subject_id' => $id, 'event' => 'staff.access_changed',
        ]);
        $audit = DB::table('access_audit_events')->value('changes');
        $change = json_decode($audit, true, flags: JSON_THROW_ON_ERROR);
        $this->assertSame('active', $change['before']['status']);
        $this->assertSame('locked', $change['after']['status']);
        $this->assertStringNotContainsString('example.test', $audit);
    }

    public function test_two_staff_devices_on_one_wifi_have_independent_polling_limits(): void
    {
        $url = '/api/v1/branches/demo-q1/tables';
        foreach (['admin', 'staff'] as $identity) {
            $this->withToken($identity);
            for ($i = 0; $i < 60; $i++) {
                $this->getJson($url)->assertOk();
            }
            $this->getJson($url)->assertTooManyRequests();
        }
    }

    public function test_granting_kitchen_at_another_branch_keeps_staff_at_the_original_branch(): void
    {
        DB::table('branches')->insert(['id' => 'q3', 'name' => 'Q3', 'address' => '', 'phone' => '', 'open_hours' => '']);
        $id = $this->withToken('staff')->postJson('/api/v1/auth/register', ['requested_role' => 'kitchen', 'branch_id' => 'q3'])->assertOk()->json('data.id');
        $this->withToken('admin')->patchJson("/api/v1/admin/registrations/$id", ['decision' => 'approved'])->assertOk();
        $this->withToken('staff')->getJson('/api/v1/branches/demo-q1/tables', ['X-DineFlow-Role' => 'staff'])->assertOk();
        $this->getJson('/api/v1/branches/q3/tables', ['X-DineFlow-Role' => 'staff'])->assertForbidden();
        $this->getJson('/api/v1/branches/q3/kitchen/orders', ['X-DineFlow-Role' => 'kitchen'])->assertOk();
        $this->getJson('/api/v1/branches/demo-q1/kitchen/orders', ['X-DineFlow-Role' => 'kitchen'])->assertForbidden();
        $this->withToken('admin')->getJson('/api/v1/admin/branches/demo-q1/staff')->assertOk()
            ->assertJsonPath('data.0.role', 'staff')->assertJsonPath('data.0.branch_ids', ['demo-q1']);
    }

    public function test_restaurant_binding_rejects_foreign_hosts_and_only_admin_edits_brand(): void
    {
        config(['dineflow.restaurant_host' => 'restaurant-a.test']);
        $this->getJson('http://other-restaurant.test/api/v1/restaurant')->assertNotFound();
        $this->getJson('http://restaurant-a.test/api/v1/restaurant')->assertOk()->assertJsonPath('data.name', 'DineFlow');
        $this->withToken('staff')->putJson('http://restaurant-a.test/api/v1/admin/restaurant', ['name' => 'A'])->assertForbidden();
        $this->withToken('admin')->putJson('http://restaurant-a.test/api/v1/admin/restaurant', ['name' => 'Nhà hàng A'])->assertOk();
        $this->getJson('http://restaurant-a.test/api/v1/restaurant')->assertOk()->assertJsonPath('data.name', 'Nhà hàng A');
    }

    public function test_customers_skip_approval_and_self_registration_cannot_grant_admin(): void
    {
        $this->withToken('new')->postJson('/api/v1/auth/register', ['requested_role' => 'admin', 'branch_id' => 'demo-q1'])
            ->assertUnprocessable();
        $this->postJson('/api/v1/auth/register', ['role' => 'admin', 'roles' => ['admin']])->assertOk();
        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.roles', []);
        $this->assertDatabaseCount('workspace_applications', 0);
    }

    public function test_rejection_preserves_history_and_locked_accounts_cannot_resubmit(): void
    {
        $fields = ['requested_role' => 'staff', 'branch_id' => 'demo-q1'];
        $this->withToken('new')->postJson('/api/v1/auth/register', $fields)->assertOk();
        $id = DB::table('workspace_applications')->value('id');
        $this->withToken('admin')->patchJson("/api/v1/admin/registrations/$id", ['decision' => 'rejected'])->assertOk();
        $this->withToken('new')->postJson('/api/v1/auth/register', $fields)->assertOk();
        $this->assertDatabaseCount('workspace_applications', 2);
        DB::table('users')->where('firebase_uid', 'approval-new')->update(['status' => 'locked']);
        $this->postJson('/api/v1/auth/register', $fields)->assertForbidden();
        $this->getJson('/api/v1/auth/registration')->assertForbidden();
    }
}
