<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use App\Orders\TableQr;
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
        config(['app.key' => 'base64:'.base64_encode(random_bytes(32))]);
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
        $qrRoute = self::BRANCH."/tables/$table/sessions/".$session['id'].'/qr';
        $this->withToken('test-kitchen')->postJson($qrRoute)->assertForbidden();
        $code = $this->withToken('test-staff')->postJson($qrRoute)->assertOk()->json('data.code');
        $this->flushHeaders();
        $guest = $this->admit($code) + ['Idempotency-Key' => str_repeat('a', 32)];
        $this->getJson(self::ROOT.'/table-session?branch_id=demo-q1', $guest)->assertOk()
            ->assertJsonPath('data.branch_id', 'demo-q1')->assertJsonMissingPath('data.code');
        $quote = $this->postJson(self::ROOT.'/order-quotes', $payload, $guest)->assertOk()
            ->assertJsonPath('data.total', 155000)->json('data.quote_version');
        $this->postJson(self::ROOT.'/order-quotes', ['branch_id' => 'demo-q1', 'items' => [
            array_replace($special, ['topping_ids' => [$topping, $topping]]),
        ]], $guest)->assertUnprocessable();
        $this->postJson(self::ROOT.'/order-quotes', ['branch_id' => 'demo-q1', 'items' => [
            array_replace($special, ['size_id' => $size + 100]),
        ]], $guest)->assertUnprocessable();
        $payload['quote_version'] = $quote;
        $availability = self::BRANCH.'/kitchen/availability/demo-tra-dao';
        $this->patchJson($availability, ['is_available' => false], ['Authorization' => 'Bearer test-kitchen'])->assertOk();
        $this->postJson(self::ROOT.'/orders', $payload, $guest)->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);
        $this->patchJson($availability, ['is_available' => true], ['Authorization' => 'Bearer test-kitchen'])->assertOk();
        $order = $this->postJson(self::ROOT.'/orders', $payload, $guest)->assertCreated()->json('data');
        $reordered = $payload;
        $reordered['items'] = [$plain, array_replace($special, ['topping_ids' => [$topping, $secondTopping]])];
        $this->postJson(self::ROOT.'/orders', $reordered, $guest)->assertOk()->assertJsonPath('data.id', $order['id']);
        $legacy = array_replace($guest, ['X-Table-Session' => $session['code']]);
        $this->postJson(self::ROOT.'/orders', $reordered, $legacy)->assertForbidden();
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
        $this->getJson($customerStatus, $this->admit(TableQr::issue($otherSession['id'], 'demo-q1')))->assertNotFound();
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
        $this->withToken('test-admin')->patchJson($otherItem, ['status' => 'preparing'])->assertForbidden();
        $this->withToken('test-kitchen')->patchJson($otherItem, ['status' => 'preparing'])->assertOk();
        $this->withToken('test-kitchen')->patchJson($otherItem, ['status' => 'ready'])->assertOk()
            ->assertJsonPath('data.order_status', 'item_completed');
        $this->patchJson($item, ['status' => 'preparing'])->assertConflict();
        $this->getJson("$kitchen?status=working")->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("$kitchen?status=completed")->assertOk()->assertJsonPath('data.0.id', $id);
        $this->withToken('test-staff')->getJson(self::BRANCH.'/orders?status=all')->assertOk()
            ->assertJsonPath('data.0.items.0.status', 'ready');
        $this->getJson(self::BRANCH."/orders?status=all&table_id=$table")->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $id);
        $this->postJson("$staffOrder/dispatch")->assertOk()->assertJsonPath('data.status', 'serving');
        $this->postJson("$staffOrder/serve")->assertOk()->assertJsonPath('data.status', 'served');
        $tableStates = collect($this->getJson(self::BRANCH.'/tables')->assertOk()->json('data'))->keyBy('id');
        $this->assertTrue($tableStates[$table]['needs_payment']);
        $this->postJson($close)->assertConflict();
        $this->getJson(self::BRANCH.'/orders/awaiting-payment')->assertOk();
        $this->postJson("$staffOrder/payment", ['method' => 'cash'])->assertConflict();
        $this->withToken('test-cashier')->getJson(self::BRANCH.'/orders/awaiting-payment')->assertOk()
            ->assertJsonPath('data.0.id', $id);
        $this->getJson(self::ROOT.'/branches/other/orders/awaiting-payment')->assertForbidden();
        $this->withToken('test-cashier')->postJson("$staffOrder/payment", ['method' => 'vietqr'])->assertUnprocessable();
        $invoice = $this->postJson(self::ROOT.'/customer/payments', ['method' => 'cash'], $guest)->assertOk()->json('data.id');
        $this->postJson(self::BRANCH."/payments/$invoice/confirm", ['verified' => true])->assertOk()->assertJsonPath('data.status', 'paid');
        $this->postJson(self::BRANCH."/payments/$invoice/confirm", ['verified' => true])->assertOk();
        $this->getJson(self::BRANCH.'/orders/awaiting-payment')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson($customerStatus, $guest)->assertOk()->assertJsonPath('data.status', 'paid')
            ->assertJsonPath('data.items.0.status', 'served');
        $this->withToken('test-staff')->postJson($close)->assertOk();
        $this->getJson($customerStatus, $guest)->assertUnauthorized();
        $this->getJson(self::ROOT.'/table-session?branch_id=demo-q1', $guest)->assertUnauthorized();

        $historyHeaders = ['Authorization' => 'Bearer test-customer'];
        $this->getJson(self::ROOT.'/customer/orders', $historyHeaders)->assertOk()
            ->assertJsonPath('data.0.id', $id)->assertJsonPath('data.0.status', 'paid');
        $this->getJson(self::ROOT."/customer/orders/$id", $historyHeaders)->assertOk()
            ->assertJsonPath('data.total', 155000)->assertJsonMissingPath('data.code');
        $this->withToken('test-kitchen')->getJson(self::ROOT.'/customer/orders')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson(self::ROOT."/customer/orders/$id")->assertNotFound();
        DB::table('users')->where('firebase_uid', 'uid-customer')->update(['status' => 'locked']);
        $this->getJson(self::ROOT.'/customer/orders', $historyHeaders)->assertForbidden();
        DB::table('users')->where('firebase_uid', 'uid-customer')->update(['status' => 'active']);

        $this->travel(2)->minutes();
        $this->withToken('test-admin')->getJson(self::ROOT.'/admin/branches/demo-q1/reports/revenue?from=2026-11-14&to=2026-11-14')
            ->assertOk()->assertJsonPath('data.orders_paid', 1)->assertJsonPath('data.cash_revenue', 155000)
            ->assertJsonPath('data.daily_net.0.date', '2026-11-14')->assertJsonPath('data.daily_net.0.net', 155000);
        $this->getJson(self::ROOT.'/admin/branches/demo-q1/reports/revenue?from=2026-11-14&to=2026-11-14&weekly_trend=1')
            ->assertOk()->assertJsonPath('data.branch_status', 'open')->assertJsonCount(7, 'data.daily_net')
            ->assertJsonPath('data.daily_net.6.net', 155000);
        $this->getJson(self::ROOT.'/admin/branches/other/reports/revenue?from=2026-11-14&to=2026-11-14')
            ->assertOk()->assertJsonPath('data.cash_revenue', 0);
    }

    public function test_qr_rejects_changed_signatures_mismatched_branches_and_expired_sessions(): void
    {
        [$table, $session] = $this->openTable();
        $path = self::BRANCH."/tables/$table/sessions/".$session['id'].'/qr';
        $this->postJson($path)->assertUnauthorized();
        $this->withToken('test-kitchen')->postJson($path)->assertForbidden();
        $code = $this->withToken('test-staff')->postJson($path)->assertOk()->json('data.code');
        $this->flushHeaders();
        $endpoint = self::ROOT.'/table-session?branch_id=';
        $this->getJson($endpoint.'other', ['X-Table-Session' => $code])->assertUnauthorized();
        $forged = substr($code, 0, -1).(str_ends_with($code, 'a') ? 'b' : 'a');
        $this->getJson($endpoint.'demo-q1', ['X-Table-Session' => $forged])->assertUnauthorized();
        $this->travel(5)->hours();
        $this->getJson($endpoint.'demo-q1', ['X-Table-Session' => $code])->assertUnauthorized();
        $this->withToken('test-staff')->postJson($path)->assertConflict();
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
        $this->withToken('test-admin')->getJson(self::ROOT.'/branches/other/kitchen/orders')->assertForbidden();
        $this->getJson(self::ROOT.'/branches/other/orders')->assertForbidden();
        $this->getJson(self::ROOT.'/admin/branches/other/orders')->assertOk();
        $this->getJson(self::ROOT.'/branches/unknown/tables')->assertNotFound();
    }

    public function test_staff_can_cancel_before_preparation_and_close_the_table(): void
    {
        [$table, $session] = $this->openTable();
        $payload = ['branch_id' => 'demo-q1', 'items' => [['menu_item_id' => 'demo-tra-dao', 'quantity' => 1]]];
        $headers = $this->admit(TableQr::issue($session['id'], 'demo-q1')) + ['Idempotency-Key' => str_repeat('b', 32)];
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

    public function test_two_diners_share_only_the_approved_session_and_bank_payment_is_verified_once(): void
    {
        config(['dineflow.payment_demo' => true]);
        [$table,$session] = $this->openTable();
        $qr = $this->withToken('test-admin')->postJson(self::BRANCH."/tables/$table/qr")->assertOk()->json('data.code');
        $this->flushHeaders();
        $this->postJson(self::ROOT.'/customer/join', ['branch_id' => 'other', 'code' => $qr], ['Authorization' => 'Bearer test-customer'])->assertNotFound();
        $this->postJson(self::ROOT.'/customer/join', ['branch_id' => 'demo-q1', 'code' => substr($qr, 0, -1).'!'], ['Authorization' => 'Bearer test-customer'])->assertNotFound();
        $a = $this->admit($qr);
        $this->getJson(self::ROOT.'/customer/session', array_replace($a, ['Authorization' => 'Bearer test-kitchen']))->assertForbidden();
        $b = $this->admit($qr, 'kitchen');
        $orders = [];
        foreach ([$a, $b, $a] as $guest) {
            $payload = ['branch_id' => 'demo-q1', 'items' => [['menu_item_id' => 'demo-tra-dao', 'quantity' => 1]]];
            $payload['quote_version'] = $this->postJson(self::ROOT.'/order-quotes', $payload, $guest)->assertOk()->json('data.quote_version');
            $orders[] = $this->postJson(self::ROOT.'/orders', $payload, $guest + ['Idempotency-Key' => bin2hex(random_bytes(16))])->assertCreated()->json('data.id');
        }
        $this->getJson(self::ROOT.'/customer/session', $b)->assertOk()->assertJsonCount(3, 'data.orders')->assertJsonPath('data.unpaid_total', 135000);
        $this->postJson(self::ROOT.'/customer/support', ['note' => 'Nước uống'], $b)->assertOk();
        $staff = ['Authorization' => 'Bearer test-staff'];
        $this->getJson(self::BRANCH.'/service-desk', $staff)->assertOk()->assertJsonPath('data.support.0.note', 'Nước uống');
        $path = self::ROOT.'/customer/payments';
        $this->postJson($path, ['method' => 'bank'], $a)->assertConflict();
        DB::table('orders')->whereIn('id', $orders)->update(['status' => 'served']);
        $pending = $this->postJson($path, ['method' => 'bank'], $a)->assertOk()->assertJsonPath('data.status', 'pending')->json('data');
        $this->assertSame(135000, $pending['amount']);
        $this->assertStringContainsString('5406135000', $pending['qr_payload']);
        $this->assertStringContainsString($pending['reference'], $pending['qr_payload']);
        $this->assertTrue($pending['is_demo']);
        $this->postJson($path, ['method' => 'bank'], $b)->assertOk()->assertJsonPath('data.id', $pending['id']);
        $this->postJson(self::ROOT.'/orders', $payload, $b + ['Idempotency-Key' => bin2hex(random_bytes(16))])->assertConflict();
        $this->postJson("$path/".$pending['id'].'/cancel', [], $b)->assertForbidden();
        $this->postJson("$path/".$pending['id'].'/cancel', [], $a)->assertOk();
        $invoice = $this->postJson($path, ['method' => 'bank'], $a)->assertOk()->json('data.id');
        $confirm = self::BRANCH."/payments/$invoice/confirm";
        $fields = ['verified' => true, 'transaction_id' => 'bank-fixture', 'amount' => 135000];
        $this->postJson($confirm, $fields, $a)->assertForbidden();
        $this->postJson($confirm, ['verified' => false] + $fields, $staff)->assertUnprocessable();
        $this->postJson($confirm, ['amount' => 1] + $fields, $staff)->assertUnprocessable();
        $this->assertDatabaseCount('payment_transactions', 0);
        $this->postJson($confirm, $fields, $staff)->assertOk();
        $this->postJson($confirm, $fields, $staff)->assertOk();
        $this->postJson($confirm, ['transaction_id' => 'other-bank-receipt'] + $fields, $staff)->assertConflict();
        $this->assertDatabaseCount('payment_transactions', 1);
        $this->getJson(self::ROOT.'/customer/session', $b)->assertOk()->assertJsonPath('data.unpaid_total', 0)->assertJsonPath('data.payment.status', 'paid');
        $refund = self::BRANCH."/payments/$invoice/refund";
        $fields = ['verified' => true, 'amount' => 45000, 'transaction_id' => 'refund-fixture', 'reason' => 'Trả món'];
        $this->postJson($refund, $fields, $staff)->assertForbidden();
        $this->withToken('test-admin')->postJson($refund, $fields)->assertOk()->assertJsonPath('data.refunded_amount', 45000);
        $this->postJson($refund, $fields)->assertOk()->assertJsonPath('data.refunded_amount', 45000);
        $this->assertDatabaseCount('payment_transactions', 2);
        $this->assertDatabaseCount('orders', 3);
        DB::table('users')->where('firebase_uid', 'uid-customer')->update(['status' => 'locked']);
        $this->getJson(self::ROOT.'/customer/session', $a)->assertForbidden();
    }

    private function admit(string $qr, string $actor = 'customer'): array
    {
        $headers = ['Authorization' => 'Bearer test-'.$actor];
        $input = ['branch_id' => 'demo-q1', 'code' => $qr];
        $member = $this->postJson(self::ROOT.'/customer/join', $input, $headers)->assertOk()->json('data');
        $this->assertSame('pending', $member['status']);
        $this->assertNull($member['code']);
        $this->patchJson(self::BRANCH.'/participants/'.$member['id'], ['status' => 'approved'], ['Authorization' => 'Bearer test-staff'])->assertOk();
        $token = $this->postJson(self::ROOT.'/customer/join', $input, $headers)->assertOk()->json('data.code');

        return $headers + ['X-Table-Session' => $token];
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
