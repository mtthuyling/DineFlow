<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Database\Seeders\DemoMenuSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class OrderWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private const ROOT = '/api/v1';

    private const BRANCH = self::ROOT.'/branches/demo-q1';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DemoMenuSeeder::class);
        DB::table('branches')->insert([
            'id' => 'other', 'name' => 'Other', 'address' => '', 'phone' => '', 'open_hours' => '',
        ]);
        $verifier = $this->mock(FirebaseTokenVerifier::class);
        foreach (['admin', 'staff', 'kitchen', 'other-kitchen', 'customer', 'cashier'] as $actor) {
            $role = $actor === 'other-kitchen' ? 'kitchen' : $actor;
            $id = DB::table('users')->insertGetId([
                'firebase_uid' => 'uid-'.$actor, 'name' => $actor, 'email' => $actor.'@example.test', 'role' => $role,
            ]);
            if (! in_array($role, ['admin', 'customer'], true)) {
                DB::table('user_branches')->insert([
                    'user_id' => $id, 'branch_id' => $actor === 'other-kitchen' ? 'other' : 'demo-q1',
                ]);
            }
            $verifier->shouldReceive('verify')->with('test-'.$actor)->andReturn([
                'uid' => 'uid-'.$actor, 'email' => $actor.'@example.test', 'name' => $actor,
            ]);
        }
    }

    public function test_table_order_runs_from_guest_quote_to_kitchen_service_cash_and_close(): void
    {
        $this->travelTo(now()->setDate(2026, 11, 13)->setTime(18, 0));
        [$table, $session] = $this->openTable();
        $optionFields = ['menu_item_id' => 'demo-tra-dao'];
        $size = DB::table('menu_item_sizes')->insertGetId($optionFields + ['name' => 'Large', 'price' => 5000]);
        $topping = DB::table('menu_item_toppings')->insertGetId($optionFields + ['name' => 'Pearl', 'price' => 4000]);
        $secondTopping = DB::table('menu_item_toppings')->insertGetId($optionFields + ['name' => 'Jelly', 'price' => 1000]);
        $ingredient = DB::table('menu_item_ingredients')->insertGetId($optionFields + ['name' => 'Mint']);
        $this->getJson(self::ROOT.'/menu-items/demo-tra-dao?branch_id=demo-q1')->assertOk()
            ->assertJsonPath('data.sizes.0.id', $size)->assertJsonPath('data.toppings.0.id', $topping)
            ->assertJsonPath('data.ingredients.0.id', $ingredient);
        $plain = $optionFields + ['quantity' => 1];
        $special = $optionFields + ['quantity' => 2, 'size_id' => $size,
            'topping_ids' => [$secondTopping, $topping], 'removed_ingredient_ids' => [$ingredient], 'note' => 'No ice'];
        $payload = ['branch_id' => 'demo-q1', 'items' => [$special, $plain]];
        $guest = ['X-Table-Session' => $session['code'], 'Idempotency-Key' => str_repeat('a', 32)];
        $quote = $this->postJson(self::ROOT.'/order-quotes', $payload, $guest)->assertOk()
            ->assertJsonPath('data.total', 155000)->json('data.quote_version');
        $this->postJson(self::ROOT.'/order-quotes', ['branch_id' => 'demo-q1', 'items' => [
            array_replace($special, ['topping_ids' => [$topping, $topping]]),
        ]], $guest)->assertUnprocessable();
        $this->postJson(self::ROOT.'/order-quotes', ['branch_id' => 'demo-q1', 'items' => [
            array_replace($special, ['size_id' => $size + 100]),
        ]], $guest)->assertUnprocessable();
        $payload['quote_version'] = $quote;
        $order = $this->postJson(self::ROOT.'/orders', $payload, $guest)->assertCreated()->json('data');
        $reordered = $payload;
        $reordered['items'] = [$plain, array_replace($special, ['topping_ids' => [$topping, $secondTopping]])];
        $this->postJson(self::ROOT.'/orders', $reordered, $guest)->assertOk()->assertJsonPath('data.id', $order['id']);
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('order_items', 2);

        $id = $order['id'];
        $staffOrder = self::BRANCH.'/orders/'.$id;
        $kitchen = self::BRANCH.'/kitchen/orders';
        $item = "$kitchen/$id/items/".$order['items'][0]['id'];
        $otherItem = "$kitchen/$id/items/".$order['items'][1]['id'];
        $close = self::BRANCH."/tables/$table/sessions/".$session['id'].'/close';
        $customerStatus = self::ROOT."/orders/$id?branch_id=demo-q1";
        $this->getJson($customerStatus)->assertUnauthorized();
        [, $otherSession] = $this->openTable();
        $this->getJson($customerStatus, ['X-Table-Session' => $otherSession['code']])->assertNotFound();
        $this->getJson($customerStatus, $guest)->assertOk()->assertJsonPath('data.status', 'pending_confirm');
        $this->withToken('test-staff')->getJson(self::BRANCH.'/orders')->assertOk()->assertJsonPath('data.0.id', $id);
        $this->postJson($close)->assertConflict();
        $this->postJson("$staffOrder/serve")->assertConflict();

        $this->withToken('test-kitchen')->getJson($kitchen)->assertOk()->assertJsonCount(0, 'data');
        $this->patchJson($item, ['status' => 'preparing'])->assertConflict();
        $this->postJson("$staffOrder/receive")->assertForbidden();
        $this->postJson("$staffOrder/payment", ['method' => 'cash'])->assertForbidden();
        $this->withToken('test-staff')->postJson("$staffOrder/receive")->assertOk();
        $this->postJson("$staffOrder/receive")->assertOk();
        $this->patchJson($item, ['status' => 'preparing'])->assertForbidden();
        $this->withToken('test-other-kitchen')->patchJson($item, ['status' => 'preparing'])->assertForbidden();

        $this->withToken('test-kitchen')->getJson($kitchen)->assertOk()->assertJsonPath('data.0.id', $id)
            ->assertJsonMissingPath('data.0.total')->assertJsonMissingPath('data.0.items.0.options.size.price')
            ->assertJsonMissingPath('data.0.items.1.options.toppings.0.price');
        $this->patchJson($item, ['status' => 'ready'])->assertConflict();
        $this->patchJson($item, ['status' => 'served'])->assertUnprocessable();
        $this->patchJson($item, ['status' => 'preparing'])->assertOk()->assertJsonPath('data.order_status', 'preparing')
            ->assertJsonPath('data.id', $order['items'][0]['id']);
        $this->patchJson($item, ['status' => 'preparing'])->assertOk();
        $this->patchJson($item, ['status' => 'ready'])->assertOk()->assertJsonPath('data.order_status', 'preparing');
        $this->withToken('test-admin')->patchJson($otherItem, ['status' => 'preparing'])->assertOk();
        $this->withToken('test-kitchen')->patchJson($otherItem, ['status' => 'ready'])->assertOk()
            ->assertJsonPath('data.order_status', 'item_completed');
        $this->patchJson($item, ['status' => 'preparing'])->assertConflict();
        $this->getJson("$kitchen?status=working")->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("$kitchen?status=completed")->assertOk()->assertJsonPath('data.0.id', $id);
        $this->withToken('test-staff')->getJson(self::BRANCH.'/orders?status=all')->assertOk()
            ->assertJsonPath('data.0.items.0.status', 'ready');
        $this->postJson("$staffOrder/dispatch")->assertOk()->assertJsonPath('data.status', 'serving');
        $this->postJson("$staffOrder/serve")->assertOk()->assertJsonPath('data.status', 'served');
        $this->postJson("$staffOrder/payment", ['method' => 'cash'])->assertForbidden();
        $this->withToken('test-cashier')->postJson("$staffOrder/payment", ['method' => 'vietqr'])->assertUnprocessable();
        $this->postJson("$staffOrder/payment", ['method' => 'cash'])->assertOk()->assertJsonPath('data.status', 'paid');
        $this->postJson("$staffOrder/payment", ['method' => 'cash'])->assertOk();
        $this->getJson($customerStatus, $guest)->assertOk()->assertJsonPath('data.status', 'paid')
            ->assertJsonPath('data.items.0.status', 'served');
        $this->withToken('test-staff')->postJson($close)->assertOk();
        $this->getJson($customerStatus, $guest)->assertUnauthorized();

        $this->withToken('test-admin')->getJson(self::ROOT.'/admin/branches/demo-q1/reports/revenue?from=2026-11-14&to=2026-11-14')
            ->assertOk()->assertJsonPath('data.orders_paid', 1)->assertJsonPath('data.cash_revenue', 155000);
        $this->getJson(self::ROOT.'/admin/branches/other/reports/revenue?from=2026-11-14&to=2026-11-14')
            ->assertOk()->assertJsonPath('data.cash_revenue', 0);
    }

    public function test_operations_reject_missing_tokens_invalid_ids_wrong_branches_and_locked_accounts(): void
    {
        $id = (string) Str::ulid();
        $this->getJson(self::BRANCH.'/orders')->assertUnauthorized();
        $this->getJson(self::BRANCH.'/kitchen/orders')->assertUnauthorized();
        $this->call('POST', self::ROOT.'/orders', server: ['CONTENT_TYPE' => 'application/json'], content: '{')
            ->assertBadRequest();
        $this->withToken('test-customer')->getJson(self::BRANCH.'/orders')->assertForbidden();
        $this->getJson(self::BRANCH.'/kitchen/orders')->assertForbidden();
        $this->withToken('test-staff')->postJson(self::BRANCH.'/orders/not-an-ulid/receive')->assertNotFound();
        $this->getJson(self::BRANCH.'/orders?page=0')->assertUnprocessable();
        $this->postJson(self::ROOT."/branches/other/orders/$id/receive")->assertForbidden();
        $this->postJson(self::BRANCH."/orders/$id/receive")->assertNotFound();
        $this->withToken('test-kitchen')->patchJson(self::BRANCH."/kitchen/orders/$id/items/not-a-number", [
            'status' => 'ready',
        ])->assertNotFound();
        $this->getJson(self::ROOT.'/branches/other/kitchen/orders')->assertForbidden();
        DB::table('users')->where('firebase_uid', 'uid-kitchen')->update(['status' => 'locked']);
        $this->getJson(self::BRANCH.'/kitchen/orders')->assertForbidden();
        $this->patchJson(self::BRANCH."/kitchen/orders/$id/items/1", ['status' => 'ready'])->assertForbidden();
        $this->withToken('test-admin')->getJson(self::ROOT.'/branches/other/kitchen/orders')->assertOk();
        $this->getJson(self::ROOT.'/branches/other/orders')->assertOk();
        $this->getJson(self::ROOT.'/branches/unknown/kitchen/orders')->assertNotFound();
    }

    public function test_staff_can_cancel_before_preparation_and_close_the_table(): void
    {
        [$table, $session] = $this->openTable();
        $payload = ['branch_id' => 'demo-q1', 'items' => [['menu_item_id' => 'demo-tra-dao', 'quantity' => 1]]];
        $headers = ['X-Table-Session' => $session['code'], 'Idempotency-Key' => str_repeat('b', 32)];
        $payload['quote_version'] = $this->postJson(self::ROOT.'/order-quotes', $payload, $headers)
            ->assertOk()->json('data.quote_version');
        $order = $this->postJson(self::ROOT.'/orders', $payload, $headers)->assertCreated()->json('data.id');
        $base = self::BRANCH."/orders/$order";

        $this->withToken('test-kitchen')->postJson("$base/cancel")->assertForbidden();
        $this->withToken('test-staff')->postJson("$base/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->postJson("$base/cancel")->assertOk();
        $this->postJson("$base/receive")->assertConflict();
        $this->postJson(self::BRANCH."/tables/$table/sessions/".$session['id'].'/close')->assertOk();
    }

    private function openTable(): array
    {
        $table = $this->withToken('test-admin')->postJson(self::BRANCH.'/tables', [
            'name' => (string) Str::ulid(), 'capacity' => 4,
        ])->assertCreated()->json('data.id');
        $session = $this->withToken('test-staff')->postJson(self::BRANCH."/tables/$table/sessions")
            ->assertCreated()->json('data');
        $this->flushHeaders();

        return [$table, $session];
    }
}
