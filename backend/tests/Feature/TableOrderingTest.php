<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use App\Orders\TableQr;
use Database\Seeders\DemoMenuSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class TableOrderingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DemoMenuSeeder::class);
        DB::table('branches')->insert([
            'id' => 'other', 'name' => 'Other', 'address' => '', 'phone' => '', 'open_hours' => '',
        ]);
    }

    public function test_table_permissions_and_branch_isolation(): void
    {
        $path = '/api/v1/branches/demo-q1/tables';
        $this->getJson($path)->assertUnauthorized();
        $this->identity('staff');
        $this->getJson($path)->assertOk();
        $this->getJson('/api/v1/branches/other/tables')->assertForbidden();
        $this->postJson($path, ['name' => 'Bàn 01', 'capacity' => 4])->assertForbidden();
    }

    public function test_table_lifecycle_and_quote_require_an_active_session(): void
    {
        $this->identity('manager');
        $path = '/api/v1/branches/demo-q1/tables';
        $this->postJson($path, ['name' => 'Bàn 01', 'capacity' => 0])->assertUnprocessable();
        $id = $this->postJson($path, ['name' => 'Bàn 01', 'capacity' => 4])->assertCreated()->json('data.id');
        $this->postJson($path, ['name' => 'Bàn 01', 'capacity' => 5])->assertConflict();

        $opened = $this->postJson("$path/$id/sessions")->assertCreated();
        $session = $opened->json('data.id');
        $code = $opened->json('data.code');
        $this->assertDatabaseHas('table_sessions', ['id' => $session, 'token_hash' => hash('sha256', $code)]);
        $this->getJson($path)->assertOk()->assertJsonPath('data.0.session_id', $session)
            ->assertJsonMissingPath('data.0.code');
        $this->postJson("$path/$id/sessions")->assertConflict();
        $this->patchJson("$path/$id", ['name' => 'Bàn 02', 'capacity' => 6, 'active' => false])->assertConflict();

        DB::table('branch_menu_items')->where('branch_id', 'demo-q1')->update(['price' => 49000]);
        $quote = '/api/v1/order-quotes';
        $items = ['branch_id' => 'demo-q1', 'items' => [['menu_item_id' => 'demo-tra-dao', 'quantity' => 2]]];
        $this->postJson($quote, $items)->assertForbidden();
        $code = $this->postJson('/api/v1/customer/join', ['branch_id' => 'demo-q1', 'code' => TableQr::issue($session, 'demo-q1')])->assertOk()->json('data.code');
        $this->withHeader('X-Table-Session', $code)->postJson($quote, $items)
            ->assertOk()->assertJsonPath('data.total', 98000)->assertJsonPath('data.table_name', 'Bàn 01');
        $this->postJson($quote, ['branch_id' => 'other'] + $items)->assertUnauthorized();
        $this->postJson($quote, ['branch_id' => 'demo-q1', 'items' => [['menu_item_id' => 'demo-tra-dao', 'quantity' => 2, 'price' => 1]]])
            ->assertUnprocessable();
        $this->postJson($quote, ['branch_id' => 'demo-q1', 'items' => [['menu_item_id' => 'unknown', 'quantity' => 1]]])
            ->assertUnprocessable();

        $this->postJson("$path/$id/sessions/$session/close")->assertOk();
        $this->postJson($quote, $items)->assertUnauthorized();
        $this->patchJson("$path/$id", ['name' => 'Bàn 02', 'capacity' => 6, 'active' => false])
            ->assertOk()->assertJsonPath('data.active', false);
        $this->postJson("$path/$id/sessions")->assertConflict();
    }

    public function test_staff_only_operates_assigned_tables_and_loses_access_when_locked(): void
    {
        DB::table('branches')->insert([
            'id' => 'b-q1', 'name' => 'Q1', 'address' => '', 'phone' => '', 'open_hours' => '',
        ]);
        $this->identity('staff', 'b-q1');
        $own = (string) Str::ulid();
        $foreign = (string) Str::ulid();
        DB::table('dining_tables')->insert([
            ['id' => $own, 'branch_id' => 'b-q1', 'name' => 'Q1 table', 'capacity' => 4],
            ['id' => $foreign, 'branch_id' => 'other', 'name' => 'Other table', 'capacity' => 4],
        ]);
        $path = '/api/v1/branches/b-q1/tables';
        $this->getJson('/api/v1/auth/me')->assertOk()
            ->assertJsonPath('data.role', 'staff')->assertJsonPath('data.branch_ids', ['b-q1']);
        $this->getJson($path)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $own);
        $this->postJson("/api/v1/branches/other/tables/$foreign/sessions")->assertForbidden();
        $this->postJson("$path/$foreign/sessions")->assertNotFound();
        $session = $this->postJson("$path/$own/sessions")->assertCreated()->json('data.id');
        $this->postJson("$path/$own/sessions/$session/close")->assertOk();
        $session = $this->postJson("$path/$own/sessions")->assertCreated()->json('data.id');
        DB::table('users')->where('firebase_uid', 'test-uid')->update(['status' => 'locked']);
        $this->getJson('/api/v1/auth/me')->assertForbidden();
        $this->getJson($path)->assertForbidden();
        $this->postJson("$path/$own/sessions/$session/close")->assertForbidden();
        $this->assertDatabaseHas('table_sessions', ['id' => $session, 'closed_at' => null]);
    }

    public function test_session_expiry_and_catalog_categories(): void
    {
        $this->getJson('/api/v1/menu-categories?branch_id=demo-q1')
            ->assertOk()->assertJsonPath('data.0.id', 'demo-drinks');
        $this->getJson('/api/v1/menu-items?branch_id=demo-q1&category_id=unknown')
            ->assertOk()->assertJsonCount(0, 'data');

        $this->identity('manager');
        $path = '/api/v1/branches/demo-q1/tables';
        $id = $this->postJson($path, ['name' => 'Bàn 01', 'capacity' => 4])->assertCreated()->json('data.id');
        $session = $this->postJson("$path/$id/sessions")->assertCreated()->json('data');
        $session['code'] = $this->postJson('/api/v1/customer/join', ['branch_id' => 'demo-q1', 'code' => TableQr::issue($session['id'], 'demo-q1')])->assertOk()->json('data.code');
        $this->travel(5)->hours();
        $this->withHeader('X-Table-Session', $session['code'])
            ->postJson('/api/v1/order-quotes', [
                'branch_id' => 'demo-q1', 'items' => [['menu_item_id' => 'demo-tra-dao', 'quantity' => 1]],
            ])
            ->assertUnauthorized();
        $this->postJson("$path/$id/sessions")->assertCreated();
        $this->assertDatabaseMissing('table_sessions', ['id' => $session['id'], 'closed_at' => null]);
    }

    public function test_cors_only_allows_the_configured_web_origin(): void
    {
        config(['cors.allowed_origins' => ['http://localhost:7357']]);
        $headers = ['Origin' => 'http://localhost:7357', 'Access-Control-Request-Method' => 'POST',
            'Access-Control-Request-Headers' => 'content-type,x-table-session,idempotency-key'];
        $allowed = $this->options('/api/v1/orders', [], $headers)
            ->assertNoContent()->assertHeader('Access-Control-Allow-Origin', 'http://localhost:7357');
        $this->assertStringContainsString('idempotency-key', strtolower($allowed->headers->get('Access-Control-Allow-Headers', '')));
        $admin = $this->options('/api/v1/admin/branches/demo-q1/menu-items/demo-tra-dao', [], [
            'Origin' => 'http://localhost:7357', 'Access-Control-Request-Method' => 'PUT',
            'Access-Control-Request-Headers' => 'authorization,content-type,x-dineflow-role',
        ])->assertNoContent()->assertHeader('Access-Control-Allow-Origin', 'http://localhost:7357');
        $this->assertContains('PUT', array_map('trim', explode(',', $admin->headers->get('Access-Control-Allow-Methods', ''))));
        $this->assertStringContainsString('x-dineflow-role', strtolower($admin->headers->get('Access-Control-Allow-Headers', '')));
        $this->flushHeaders();
        $denied = $this->options('/api/v1/orders', [], array_replace($headers, ['Origin' => 'https://example.test']));
        $this->assertNotContains($denied->headers->get('Access-Control-Allow-Origin'), ['https://example.test', '*']);
    }

    private function identity(string $role, string $branch = 'demo-q1'): void
    {
        $id = DB::table('users')->insertGetId([
            'firebase_uid' => 'test-uid', 'name' => 'Test operator', 'email' => 'operator@example.test',
            'role' => $role,
        ]);
        DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => $branch]);
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')->with('test-token')
            ->andReturn(['uid' => 'test-uid', 'name' => 'Test operator', 'email' => 'operator@example.test']);
        $this->withToken('test-token');
    }
}
