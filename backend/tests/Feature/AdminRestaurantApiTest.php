<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Database\Seeders\DemoMenuSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Kreait\Firebase\Auth\UserRecord;
use Kreait\Firebase\Contract\Auth;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AdminRestaurantApiTest extends TestCase
{
    use RefreshDatabase;

    private const ADMIN = '/api/v1/admin';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DemoMenuSeeder::class);
        DB::table('branches')->insert([
            'id' => 'other', 'name' => 'Other', 'address' => '', 'phone' => '', 'open_hours' => '',
        ]);
    }

    public static function unauthorizedRoles(): array
    {
        return array_map(fn (string $role): array => [$role], ['customer', 'staff', 'kitchen', 'manager', 'cashier']);
    }

    #[DataProvider('unauthorizedRoles')]
    public function test_every_administrative_route_checks_database_role(string $role): void
    {
        $this->authenticate($role);
        foreach ([
            ['GET', '/branches'], ['POST', '/branches'],
            ['GET', '/categories/demo-drinks'], ['PATCH', '/menu-items/demo-tra-dao'],
            ['POST', '/menu-items/demo-tra-dao/options/sizes'], ['PATCH', '/menu-items/demo-tra-dao/options/toppings/1'],
            ['GET', '/branches/demo-q1/menu-items'], ['PUT', '/branches/demo-q1/menu-items/demo-tra-dao'],
            ['GET', '/branches/demo-q1/staff'], ['POST', '/branches/demo-q1/staff'], ['PATCH', '/staff/1'],
            ['GET', '/branches/demo-q1/orders'], ['GET', '/branches/demo-q1/reports/revenue'],
        ] as [$method, $path]) {
            if ($role === 'manager' && in_array($path, ['/branches/demo-q1/orders', '/branches/demo-q1/reports/revenue'], true)) {
                continue; // Branch-scoped reads are covered by ManagerWorkspaceTest.
            }
            $this->json($method, self::ADMIN.$path, ['role' => 'admin'])->assertForbidden();
        }
    }

    public function test_admin_manages_catalog_with_branch_prices_and_soft_deactivation(): void
    {
        $this->getJson(self::ADMIN.'/branches')->assertUnauthorized();
        $this->authenticate('admin');
        $this->postJson(self::ADMIN.'/branches', ['name' => 'Incomplete'])->assertUnprocessable();
        $branch = $this->postJson(self::ADMIN.'/branches', [
            'name' => 'New branch', 'address' => 'Test address', 'phone' => '0123456789', 'open_hours' => '08:00–22:00',
        ])->assertCreated()->json('data.id');
        $category = $this->postJson(self::ADMIN.'/categories', ['name' => 'Food'])->assertCreated()->json('data.id');
        $this->getJson(self::ADMIN.'/categories')->assertOk()->assertJsonCount(2, 'data');
        $item = $this->postJson(self::ADMIN.'/menu-items', [
            'name' => 'Dish', 'category_id' => $category, 'price' => 42000,
        ])->assertCreated()->json('data.id');
        $size = $this->postJson(self::ADMIN."/menu-items/$item/options/sizes", [
            'name' => 'Large', 'price' => 6000,
        ])->assertCreated()->json('data.id');
        $this->patchJson(self::ADMIN."/menu-items/demo-tra-dao/options/sizes/$size", [
            'name' => 'Invalid reassignment', 'price' => 5000,
        ])->assertNotFound();
        $this->patchJson(self::ADMIN."/menu-items/$item/options/sizes/$size", [
            'name' => 'Extra large', 'price' => 7000,
        ])->assertOk();
        $this->getJson(self::ADMIN."/menu-items/$item")->assertOk()->assertJsonPath('data.sizes.0.price', 7000);
        $this->putJson(self::ADMIN."/branches/$branch/menu-items/$item", ['is_available' => true, 'price' => 50000])
            ->assertOk();
        $this->getJson(self::ADMIN."/branches/$branch/menu-items")->assertOk()->assertJsonPath('data.0.price', 50000);
        $this->getJson("/api/v1/menu-items/$item?branch_id=$branch")->assertOk()->assertJsonPath('data.price', 50000);
        $this->patchJson(self::ADMIN."/menu-items/$item/options/sizes/$size", ['active' => false])->assertOk();
        $this->getJson("/api/v1/menu-items/$item?branch_id=$branch")->assertOk()->assertJsonCount(0, 'data.sizes');
        $this->getJson("/api/v1/menu-items/$item?branch_id=other")->assertNotFound();
        $this->patchJson(self::ADMIN."/menu-items/$item", ['is_available' => false])->assertOk();
        $this->getJson("/api/v1/menu-items/$item?branch_id=$branch")->assertNotFound();
        $this->patchJson(self::ADMIN."/branches/$branch", ['status' => 'maintenance'])->assertOk();
        $this->getJson(self::ADMIN."/branches/$branch")->assertOk()->assertJsonPath('data.status', 'maintenance');
        $this->patchJson(self::ADMIN."/categories/$category", ['active' => false])->assertOk();
        $this->getJson(self::ADMIN.'/branches/missing/orders')->assertNotFound();
        $this->getJson(self::ADMIN.'/branches/other/reports/revenue?from=2026-11-15&to=2026-11-14')->assertUnprocessable();
        $this->assertDatabaseHas('menu_items', ['id' => $item]);
    }

    public function test_personnel_requires_verified_firebase_identity_and_cannot_grant_admin(): void
    {
        $admin = $this->authenticate('admin');
        $firebase = $this->mock(Auth::class);
        $firebase->shouldReceive('getUser')->with('new-kitchen')->andReturn(UserRecord::fromResponseData([
            'localId' => 'new-kitchen', 'email' => 'kitchen@example.test', 'emailVerified' => true, 'createdAt' => '1699999999000',
        ]));
        $firebase->shouldReceive('getUser')->with('unverified')->andReturn(UserRecord::fromResponseData([
            'localId' => 'unverified', 'email' => 'unverified@example.test', 'emailVerified' => false, 'createdAt' => '1699999999000',
        ]));
        $path = self::ADMIN.'/branches/demo-q1/staff';
        $this->postJson($path, ['firebase_uid' => 'new-kitchen', 'name' => 'Cook', 'role' => 'admin'])->assertUnprocessable();
        $this->postJson($path, ['firebase_uid' => 'unverified', 'name' => 'Cook', 'role' => 'kitchen'])->assertUnprocessable();
        $payload = ['firebase_uid' => 'new-kitchen', 'name' => 'Cook', 'role' => 'kitchen'];
        $user = $this->postJson($path, $payload)->assertCreated()->assertJsonPath('data.branch_ids', ['demo-q1'])
            ->assertJsonMissingPath('data.firebase_uid')->json('data.id');
        $this->postJson($path, $payload)->assertConflict();
        $this->getJson($path)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.branch_ids', ['demo-q1']);
        $this->getJson(self::ADMIN.'/branches/other/staff')->assertOk()->assertJsonCount(0, 'data');
        $this->patchJson(self::ADMIN."/staff/$user", ['role' => 'admin'])->assertUnprocessable();
        $this->patchJson(self::ADMIN."/staff/$user", ['branch_ids' => []])->assertUnprocessable();
        $this->patchJson(self::ADMIN."/staff/$user", ['branch_ids' => ['missing']])->assertUnprocessable();
        $this->patchJson(self::ADMIN."/staff/$admin", ['status' => 'locked'])->assertNotFound();
        $this->patchJson(self::ADMIN."/staff/$user", [
            'branch_ids' => ['other'], 'role' => 'staff', 'status' => 'locked',
        ])->assertOk()->assertJsonPath('data.branch_ids', ['other'])->assertJsonPath('data.status', 'locked');
        $this->getJson($path)->assertOk()->assertJsonCount(0, 'data');
        $this->getJson(self::ADMIN.'/branches/other/staff')->assertOk()->assertJsonPath('data.0.role', 'staff');
        $this->assertDatabaseHas('users', ['id' => $admin, 'role' => 'admin', 'status' => 'active']);
    }

    private function authenticate(string $role): int
    {
        $identity = ['uid' => 'uid-'.$role, 'name' => $role, 'email' => $role.'@example.test'];
        $id = DB::table('users')->insertGetId([
            'firebase_uid' => $identity['uid'], 'name' => $identity['name'], 'email' => $identity['email'], 'role' => $role,
        ]);
        if (! in_array($role, ['admin', 'customer'], true)) {
            DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'demo-q1']);
        }
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')->with('test-token')->andReturn($identity);
        $this->withToken('test-token');

        return $id;
    }
}
