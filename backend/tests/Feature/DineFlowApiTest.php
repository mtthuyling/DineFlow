<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DineFlowApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_auth_requires_a_bearer_token(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_new_identity_has_no_employee_grants_and_lock_denies_access(): void
    {
        $this->verifiedIdentity();

        $this->withToken('test-token')->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.roles', []);
        $this->getJson('/api/v1/admin/branches')->assertForbidden();

        DB::table('users')->where('firebase_uid', 'test-uid')->update([
            'firebase_uid' => 'test-uid', 'email' => 'example@example.test',
            'name' => 'Cashier', 'role' => 'cashier', 'status' => 'locked',
        ]);
        $this->withToken('test-token')->getJson('/api/v1/auth/me')->assertForbidden();
    }

    public function test_me_uses_database_role_and_branch_assignments(): void
    {
        $this->verifiedIdentity();
        $this->createBranches();
        $id = DB::table('users')->insertGetId([
            'firebase_uid' => 'test-uid', 'email' => 'example@example.test',
            'name' => 'Cashier', 'role' => 'cashier',
        ]);
        $this->withToken('test-token')->getJson('/api/v1/branches/b-q1/tables')->assertForbidden();

        DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'b-q1']);
        $this->withToken('test-token')
            ->getJson('/api/v1/auth/me?role=admin&branch_id=b-q3')
            ->assertOk()
            ->assertJsonPath('data.role', 'staff')
            ->assertJsonPath('data.branch_ids', ['b-q1']);
    }

    public function test_customer_provisioning_is_idempotent_and_ignores_input_role(): void
    {
        config(['dineflow.customer_provisioning' => true]);
        $this->verifiedIdentity();

        for ($attempt = 0; $attempt < 2; $attempt++) {
            $this->withToken('test-token')
                ->getJson('/api/v1/auth/me?role=admin')
                ->assertOk()
                ->assertJsonPath('data.role', null)
                ->assertJsonPath('data.branch_ids', []);
        }
        $this->assertDatabaseCount('users', 1);
    }

    public function test_menu_requires_valid_branch_and_pagination_parameters(): void
    {
        $this->getJson('/api/v1/menu-items?per_page=51')
            ->assertUnprocessable()->assertJsonValidationErrors(['branch_id', 'per_page']);
        $this->getJson('/api/v1/menu-items?branch_id=missing')->assertNotFound();
    }

    public function test_public_menu_filters_by_branch_and_resolves_branch_prices(): void
    {
        $this->createBranches();
        DB::table('categories')->insert(['id' => 'drinks', 'name' => 'Drinks']);
        DB::table('menu_items')->insert([
            ['id' => 'tea', 'category_id' => 'drinks', 'name' => 'Peach tea', 'price' => 30000],
            ['id' => 'coffee', 'category_id' => 'drinks', 'name' => 'Coffee', 'price' => 25000],
        ]);
        DB::table('branch_menu_items')->insert([
            ['branch_id' => 'b-q1', 'menu_item_id' => 'tea', 'price' => 35000],
            ['branch_id' => 'b-q3', 'menu_item_id' => 'coffee', 'price' => null],
        ]);
        $this->getJson('/api/v1/branches?per_page=1')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('meta.last_page', 2);
        $this->getJson('/api/v1/menu-items?branch_id=b-q1&search=tea')
            ->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', 'tea')->assertJsonPath('data.0.price', 35000);
        $this->getJson('/api/v1/menu-items?branch_id=b-q3&search=tea')
            ->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/menu-items?branch_id=b-q1&search=%25')
            ->assertOk()->assertJsonCount(0, 'data');
    }

    private function verifiedIdentity(): void
    {
        // Thay điểm gọi Firebase để kiểm tra quy tắc MySQL độc lập với mạng.
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')
            ->with('test-token')->andReturn([
                'uid' => 'test-uid', 'email' => 'example@example.test', 'name' => 'Test user',
            ]);
    }

    private function createBranches(): void
    {
        DB::table('branches')->insert([
            ['id' => 'b-q1', 'name' => 'Quận 1', 'address' => '', 'phone' => '', 'open_hours' => '08:00 - 21:00'],
            ['id' => 'b-q3', 'name' => 'Quận 3', 'address' => '', 'phone' => '', 'open_hours' => '08:00 - 21:00'],
        ]);
    }
}
