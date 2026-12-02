<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use App\Orders\LiveOrderQueue;
use App\Orders\QueuePushDelivery;
use Carbon\CarbonImmutable;
use Database\Seeders\DemoMenuSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Kreait\Firebase\Contract\Messaging;
use Tests\TestCase;

class LiveOrderQueueTest extends TestCase
{
    use RefreshDatabase;

    private string $session;

    private string $code;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DemoMenuSeeder::class);
        $this->travelTo(CarbonImmutable::parse('2026-11-20T16:59:00Z'));
        $table = (string) Str::ulid();
        $this->session = (string) Str::ulid();
        $this->code = str_repeat('b', 48);
        DB::table('dining_tables')->insert(['id' => $table, 'branch_id' => 'demo-q1', 'name' => 'Queue test', 'capacity' => 4]);
        foreach (['staff', 'kitchen', 'admin', 'customer'] as $role) {
            $user = DB::table('users')->insertGetId([
                'firebase_uid' => 'queue-'.$role, 'name' => $role, 'email' => $role.'@example.test',
                'role' => $role, 'status' => 'active',
            ]);
            DB::table('user_branches')->insert(['user_id' => $user, 'branch_id' => 'demo-q1']);
        }
        DB::table('table_sessions')->insert([
            'id' => $this->session, 'table_id' => $table, 'token_hash' => hash('sha256', $this->code),
            'expires_at' => now()->addDay(), 'opened_at' => now(),
            'opened_by' => DB::table('users')->where('role', 'staff')->value('id'),
        ]);
        $this->code = 'pa1.'.bin2hex(random_bytes(32));
        DB::table('session_participants')->insert(['table_session_id' => $this->session, 'user_id' => $user,
            'access_hash' => hash('sha256', $this->code), 'status' => 'approved']);
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')->andReturnUsing(
            fn ($token) => ['uid' => 'queue-'.$token, 'email' => $token.'@example.test', 'name' => $token],
        );
    }

    private function order(string $status = 'pending_confirm', string $branch = 'demo-q1'): string
    {
        $id = (string) Str::ulid();
        DB::table('orders')->insert([
            'id' => $id, 'branch_id' => $branch, 'table_session_id' => $this->session,
            'table_name' => 'Queue test', 'status' => $status, 'total' => 45000,
            'idempotency_key' => bin2hex(random_bytes(16)), 'request_hash' => str_repeat('a', 64),
            'created_at' => now(), 'updated_at' => now(),
        ]);
        DB::table('order_items')->insert([
            'order_id' => $id, 'menu_item_id' => 'demo-tra-dao', 'name' => 'Tea', 'quantity' => 1,
            'unit_price' => 45000, 'total' => 45000,
        ]);

        return $id;
    }

    private function accept(string $order): void
    {
        $this->withToken('staff')->postJson("/api/v1/branches/demo-q1/orders/$order/receive")->assertOk();
    }

    public function test_numbers_reset_at_vietnam_midnight_per_branch_and_cancelled_numbers_are_never_reused(): void
    {
        $first = $this->order();
        $this->accept($first);
        $this->accept($first);
        $this->assertDatabaseHas('orders', ['id' => $first, 'queue_day' => '2026-11-20', 'queue_number' => 1]);
        $this->withToken('staff')->postJson("/api/v1/branches/demo-q1/orders/$first/cancel")->assertOk();
        $second = $this->order();
        $this->accept($second);
        $this->assertDatabaseHas('orders', ['id' => $second, 'queue_number' => 2]);
        $this->travelTo(CarbonImmutable::parse('2026-11-20T17:00:00Z'));
        $third = $this->order();
        $this->accept($third);
        $this->assertDatabaseHas('orders', ['id' => $third, 'queue_day' => '2026-11-21', 'queue_number' => 1]);
        $this->assertSame(1, app(LiveOrderQueue::class)->snapshot(DB::table('orders')->find($third))['orders_ahead']);
        DB::table('branches')->insert(['id' => 'q2', 'name' => 'Q2', 'address' => '', 'phone' => '', 'open_hours' => '']);
        $other = $this->order(branch: 'q2');
        $this->withToken('admin')->postJson("/api/v1/branches/q2/orders/$other/receive")->assertForbidden();
        DB::table('user_branches')->insert(['user_id' => DB::table('users')->where('firebase_uid', 'queue-staff')->value('id'), 'branch_id' => 'q2']);
        $this->withToken('staff')->postJson("/api/v1/branches/q2/orders/$other/receive")->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $other, 'queue_day' => '2026-11-21', 'queue_number' => 1]);
    }

    public function test_queue_counts_real_waiting_orders_and_includes_legacy_backlog(): void
    {
        $legacy = $this->order('preparing');
        $one = $this->order();
        $two = $this->order();
        $three = $this->order();
        $pending = $this->order();
        foreach ([$one, $two, $three] as $id) {
            $this->accept($id);
        }
        $this->withToken('staff')->postJson("/api/v1/branches/demo-q1/orders/$two/cancel")->assertOk();
        $this->getJson("/api/v1/orders/$three?branch_id=demo-q1", ['Authorization' => 'Bearer customer', 'X-Table-Session' => $this->code])
            ->assertOk()->assertJsonPath('data.queue.label', '003')->assertJsonPath('data.queue.orders_ahead', 2)
            ->assertJsonPath('data.queue.estimated_wait_minutes', null)->assertJsonPath('data.queue.near_turn', true);
        $this->getJson("/api/v1/orders/$pending?branch_id=demo-q1", ['Authorization' => 'Bearer customer', 'X-Table-Session' => $this->code])
            ->assertOk()->assertJsonPath('data.queue.number', null)->assertJsonPath('data.queue.orders_ahead', null);
        $this->withToken('staff')->getJson('/api/v1/branches/demo-q1/queue')
            ->assertOk()->assertJsonCount(3, 'data')->assertJsonPath('data.0.id', $legacy);
        $this->withToken('kitchen')->getJson('/api/v1/branches/demo-q1/queue')->assertForbidden();
        $this->withToken('customer')->getJson('/api/v1/branches/demo-q1/queue')->assertForbidden();
        $this->getJson("/api/v1/orders/$three?branch_id=demo-q1", ['X-Table-Session' => str_repeat('f', 48)])
            ->assertForbidden();
    }

    public function test_preparation_transitions_update_customers_and_emit_ready_once(): void
    {
        $id = $this->order();
        $this->accept($id);
        $this->travel(10)->minutes();
        $item = DB::table('order_items')->where('order_id', $id)->value('id');
        $path = "/api/v1/branches/demo-q1/kitchen/orders/$id/items/$item";
        $this->withToken('staff')->patchJson($path, ['status' => 'preparing'])->assertForbidden();
        $this->withToken('kitchen')->patchJson($path, ['status' => 'preparing'])->assertOk();
        $this->withToken('staff')->postJson("/api/v1/branches/demo-q1/orders/$id/receive")->assertOk()
            ->assertJsonPath('data.status', 'preparing')->assertJsonPath('data.queue.number', 1);
        $this->withToken('kitchen');
        $this->patchJson($path, ['status' => 'ready'])->assertOk();
        $this->patchJson($path, ['status' => 'ready'])->assertOk();
        $this->getJson("/api/v1/orders/$id?branch_id=demo-q1", ['Authorization' => 'Bearer customer', 'X-Table-Session' => $this->code])
            ->assertOk()->assertJsonPath('data.status', 'item_completed')->assertJsonPath('data.queue.ready', true)
            ->assertJsonPath('data.queue.orders_ahead', null)->assertJsonPath('data.queue.estimated_wait_minutes', 0);
        $this->assertSame(1, DB::table('order_queue_events')->where('order_id', $id)->where('type', 'ready')->count());
        $this->assertSame(1, DB::table('order_queue_events')->where('order_id', $id)->where('type', 'near_turn')->count());
    }

    public function test_eta_is_calculated_from_completed_orders_in_the_same_branch(): void
    {
        for ($i = 0; $i < 3; $i++) {
            $sample = $this->order('served');
            DB::table('orders')->where('id', $sample)->update([
                'queue_entered_at' => now()->subMinutes(20 - $i * 2),
                'queue_ready_at' => now()->subMinutes(10 - $i * 2),
            ]);
        }
        $first = $this->order();
        $target = $this->order();
        $this->accept($first);
        $this->accept($target);
        $this->getJson("/api/v1/orders/$target?branch_id=demo-q1", ['Authorization' => 'Bearer customer', 'X-Table-Session' => $this->code])
            ->assertOk()->assertJsonPath('data.queue.orders_ahead', 1)
            ->assertJsonPath('data.queue.estimate_samples', 3)->assertJsonPath('data.queue.estimated_wait_minutes', 12);
    }

    public function test_scheduled_orders_wait_until_due_and_reserve_numbers_on_their_service_day(): void
    {
        $id = $this->order();
        $this->withToken('staff')->postJson("/api/v1/branches/demo-q1/orders/$id/receive", [
            'scheduled_for' => '2026-11-21T09:00:00+07:00',
        ])->assertOk()->assertJsonPath('data.queue.business_day', '2026-11-21')
            ->assertJsonPath('data.queue.number', 1)->assertJsonPath('data.queue.is_scheduled', true);
        $this->getJson('/api/v1/branches/demo-q1/queue')->assertOk()->assertJsonCount(0, 'data');
        $this->withToken('kitchen')->getJson('/api/v1/branches/demo-q1/kitchen/orders')->assertOk()->assertJsonCount(0, 'data');
        $item = DB::table('order_items')->where('order_id', $id)->value('id');
        $this->patchJson("/api/v1/branches/demo-q1/kitchen/orders/$id/items/$item", ['status' => 'preparing'])->assertConflict();
        $this->travelTo(CarbonImmutable::parse('2026-11-21T02:00:00Z'));
        DB::table('table_sessions')->where('id', $this->session)->update(['expires_at' => now()->subMinute()]);
        $this->getJson("/api/v1/orders/$id?branch_id=demo-q1", ['Authorization' => 'Bearer customer', 'X-Table-Session' => $this->code])
            ->assertOk()->assertJsonPath('data.queue.label', '001');
        $this->withToken('staff')->getJson('/api/v1/branches/demo-q1/queue')->assertOk()->assertJsonCount(1, 'data');
        $second = $this->order();
        $this->accept($second);
        $this->assertDatabaseHas('orders', ['id' => $second, 'queue_day' => '2026-11-21', 'queue_number' => 2]);
        $this->withToken('kitchen')->patchJson("/api/v1/branches/demo-q1/kitchen/orders/$id/items/$item", ['status' => 'preparing'])
            ->assertOk();
    }

    public function test_push_subscriptions_require_the_order_table_session_and_delivery_is_deduplicated(): void
    {
        $id = $this->order();
        $token = str_repeat('push-test-', 10);
        $path = "/api/v1/orders/$id/push";
        $body = ['branch_id' => 'demo-q1', 'token' => $token];
        $this->postJson($path, $body)->assertUnauthorized();
        $this->postJson($path, $body, ['Authorization' => 'Bearer customer', 'X-Table-Session' => $this->code])->assertOk();
        $this->postJson($path, $body, ['Authorization' => 'Bearer customer', 'X-Table-Session' => $this->code])->assertOk();
        $this->assertDatabaseCount('order_push_subscriptions', 1);
        $stored = DB::table('order_push_subscriptions')->first();
        $this->assertNotSame($token, $stored->token);
        $this->assertSame($token, Crypt::decryptString($stored->token));
        $this->accept($id);
        config(['dineflow.push_enabled' => true]);
        $this->mock(Messaging::class)->shouldReceive('send')->once()->andReturn(['name' => 'test-delivery']);
        $delivery = app(QueuePushDelivery::class);
        $this->assertSame(1, $delivery->deliver()['sent']);
        $this->assertSame(0, $delivery->deliver()['sent']);
        $this->assertDatabaseCount('order_push_deliveries', 1);
    }

    public function test_ambiguous_push_failure_is_recorded_without_automatic_duplicate_send(): void
    {
        $id = $this->order();
        DB::table('order_push_subscriptions')->insert([
            'order_id' => $id, 'token_hash' => str_repeat('a', 64), 'token' => Crypt::encryptString('test-push-token'),
            'created_at' => now(), 'updated_at' => now(),
        ]);
        $this->accept($id);
        config(['dineflow.push_enabled' => true]);
        $this->mock(Messaging::class)->shouldReceive('send')->once()->andThrow(new \RuntimeException('timeout'));
        $this->assertSame(1, app(QueuePushDelivery::class)->deliver()['unknown']);
        $this->assertSame(0, app(QueuePushDelivery::class)->deliver()['sent']);
        $this->assertDatabaseHas('order_push_deliveries', ['status' => 'unknown']);
    }
}
