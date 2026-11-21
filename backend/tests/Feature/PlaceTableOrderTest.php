<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use App\Orders\TableParticipation;
use App\Orders\TableQr;
use Database\Seeders\DemoMenuSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class PlaceTableOrderTest extends TestCase
{
    use RefreshDatabase;

    private const ITEMS = [
        'branch_id' => 'demo-q1',
        'items' => [['menu_item_id' => 'demo-tra-dao', 'quantity' => 2]],
    ];

    public function test_order_is_saved_once_and_retry_keeps_the_original_price(): void
    {
        $this->openSession();
        $payload = $this->quotedPayload();
        $key = bin2hex(random_bytes(16));

        $first = $this->withHeader('Idempotency-Key', $key)->postJson('/api/v1/orders', $payload);
        $first->assertCreated()->assertJsonPath('data.total', 90000)
            ->assertJsonPath('data.status', 'pending_confirm')
            ->assertJsonPath('data.items.0.unit_price', 45000)
            ->assertJsonMissingPath('data.idempotency_key');
        $orderId = $first->json('data.id');

        DB::table('branch_menu_items')->where('menu_item_id', 'demo-tra-dao')->update(['price' => 50000]);
        $this->postJson('/api/v1/orders', $payload)->assertOk()
            ->assertJsonPath('data.id', $orderId)->assertJsonPath('data.total', 90000);
        $different = $payload;
        $different['items'][0]['quantity'] = 3;
        $this->postJson('/api/v1/orders', $different)->assertConflict();
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('order_items', 1);
        $this->assertDatabaseHas('order_items', [
            'order_id' => $orderId, 'name' => 'Trà đào (demo)', 'quantity' => 2, 'unit_price' => 45000,
        ]);
    }

    public function test_changed_prices_and_closed_sessions_do_not_write_orders(): void
    {
        $sessionId = $this->openSession();
        $payload = $this->quotedPayload();
        $this->postJson('/api/v1/orders', $payload)->assertUnprocessable();
        $this->withHeader('Idempotency-Key', bin2hex(random_bytes(16)));
        DB::table('branch_menu_items')->where('menu_item_id', 'demo-tra-dao')->update(['price' => 50000]);
        $this->postJson('/api/v1/orders', $payload)->assertConflict();

        $fresh = $this->quotedPayload();
        $tampered = $fresh;
        $tampered['items'][0]['price'] = 1;
        $this->postJson('/api/v1/orders', $tampered)->assertUnprocessable();

        DB::table('table_sessions')->where('id', $sessionId)->update(['closed_at' => now()]);
        $this->postJson('/api/v1/orders', $fresh)->assertUnauthorized();
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('order_items', 0);
    }

    public function test_idempotency_key_is_scoped_to_each_session(): void
    {
        $this->openSession();
        $key = bin2hex(random_bytes(16));
        $this->withHeader('Idempotency-Key', $key);
        $first = $this->postJson('/api/v1/orders', $this->quotedPayload())->assertCreated()->json('data.id');

        $this->openSession();
        $second = $this->postJson('/api/v1/orders', $this->quotedPayload())->assertCreated()->json('data.id');

        $this->assertNotSame($first, $second);
        $this->assertDatabaseCount('orders', 2);
    }

    public function test_retries_work_for_orders_saved_by_the_previous_contract(): void
    {
        $session = $this->openSession();
        $payload = $this->quotedPayload();
        $id = (string) Str::ulid();
        $key = str_repeat('a', 32);
        DB::table('orders')->insert([
            'id' => $id, 'table_session_id' => $session, 'branch_id' => 'demo-q1', 'table_name' => 'Test',
            'total' => 90000, 'idempotency_key' => $key,
            'request_hash' => hash('sha256', json_encode([['demo-tra-dao' => 2], $payload['quote_version']], JSON_THROW_ON_ERROR)),
        ]);
        DB::table('order_items')->insert([
            'order_id' => $id, 'menu_item_id' => 'demo-tra-dao', 'name' => 'Test dish', 'quantity' => 2,
            'unit_price' => 45000, 'total' => 90000,
        ]);

        $this->withHeader('Idempotency-Key', $key)->postJson('/api/v1/orders', $payload)
            ->assertOk()->assertJsonPath('data.id', $id)->assertJsonPath('data.items.0.options', null);
        $this->assertDatabaseCount('orders', 1);
    }

    private function quotedPayload(): array
    {
        return self::ITEMS + [
            'quote_version' => $this->postJson('/api/v1/order-quotes', self::ITEMS)
                ->assertOk()->json('data.quote_version'),
        ];
    }

    private function openSession(): string
    {
        if (! DB::table('branches')->where('id', 'demo-q1')->exists()) {
            $this->seed(DemoMenuSeeder::class);
        }
        $table = (string) Str::ulid();
        $session = (string) Str::ulid();
        $code = bin2hex(random_bytes(24));
        $staff = DB::table('users')->insertGetId([
            'firebase_uid' => $session, 'name' => 'Operator', 'email' => 'operator@example.test', 'role' => 'staff',
        ]);
        DB::table('dining_tables')->insert([
            'id' => $table, 'branch_id' => 'demo-q1', 'name' => $table, 'capacity' => 4,
        ]);
        DB::table('table_sessions')->insert([
            'id' => $session, 'table_id' => $table, 'opened_by' => $staff, 'token_hash' => hash('sha256', $code),
            'opened_at' => now(), 'expires_at' => now()->addHour(),
        ]);
        $identity = ['uid' => $session, 'email' => 'operator@example.test', 'name' => 'Operator'];
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')->with('test-user')->andReturn($identity);
        DB::table('user_branches')->insert(['user_id' => $staff, 'branch_id' => 'demo-q1']);
        $qr = TableQr::issue($session, 'demo-q1');
        $member = app(TableParticipation::class)->join($identity, 'demo-q1', $qr);
        $this->withToken('test-user')->withHeader('X-Table-Session', $member['code']);

        return $session;
    }
}
