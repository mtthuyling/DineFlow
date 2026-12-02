<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Database\Seeders\DemoMenuSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class MenuAvailabilityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DemoMenuSeeder::class);
        DB::table('branches')->insert(['id' => 'other', 'name' => 'Other', 'address' => '', 'phone' => '', 'open_hours' => '']);
        DB::table('branch_menu_items')->insert(['branch_id' => 'other', 'menu_item_id' => 'demo-tra-dao']);
        $verifier = $this->mock(FirebaseTokenVerifier::class);
        foreach (['kitchen', 'staff', 'customer', 'admin'] as $role) {
            $id = DB::table('users')->insertGetId(['firebase_uid' => $role, 'email' => "$role@example.test", 'name' => $role, 'role' => $role]);
            DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'demo-q1']);
            $verifier->shouldReceive('verify')->with($role)->andReturn(['uid' => $role, 'email' => "$role@example.test", 'name' => $role]);
        }
    }

    public function test_sold_out_and_resume_apply_only_to_the_selected_branch(): void
    {
        $headers = ['Authorization' => 'Bearer kitchen'];
        $path = '/api/v1/branches/demo-q1/kitchen/availability';
        $this->getJson($path, $headers)->assertOk();
        $this->patchJson("$path/demo-tra-dao", ['is_available' => false], $headers)->assertOk()->assertJsonPath('data.is_available', false);
        $this->getJson('/api/v1/menu-items/demo-tra-dao?branch_id=demo-q1')->assertNotFound();
        $this->getJson('/api/v1/menu-items/demo-tra-dao?branch_id=other')->assertOk();
        $this->getJson($path.'?search=Trà', $headers)->assertOk()->assertJsonPath('data.0.is_available', false);
        $this->patchJson("$path/demo-tra-dao", ['is_available' => true], $headers)->assertOk();
        $this->patchJson("$path/demo-tra-dao", ['is_available' => true], $headers)->assertOk();
        $this->getJson('/api/v1/menu-items/demo-tra-dao?branch_id=demo-q1')->assertOk();
        $this->assertDatabaseHas('menu_items', ['id' => 'demo-tra-dao', 'is_available' => true]);
    }

    public function test_permissions_validation_and_global_disable_are_preserved(): void
    {
        $path = '/api/v1/branches/demo-q1/kitchen/availability';
        $this->getJson($path)->assertUnauthorized();
        foreach (['staff', 'customer'] as $role) {
            $this->getJson($path, ['Authorization' => "Bearer $role"])->assertForbidden();
            $this->patchJson("$path/demo-tra-dao", ['is_available' => false], ['Authorization' => "Bearer $role"])->assertForbidden();
        }
        $headers = ['Authorization' => 'Bearer kitchen'];
        $this->patchJson('/api/v1/branches/other/kitchen/availability/demo-tra-dao', ['is_available' => false], $headers)->assertForbidden();
        $this->patchJson("$path/missing", ['is_available' => false], $headers)->assertNotFound();
        $this->patchJson("$path/demo-tra-dao", [], $headers)->assertUnprocessable();
        $this->patchJson("$path/demo-tra-dao", ['is_available' => 'yes'], $headers)->assertUnprocessable();
        DB::table('menu_items')->where('id', 'demo-tra-dao')->update(['is_available' => false]);
        $this->getJson($path.'?search=Trà', $headers)->assertOk()->assertJsonPath('data.0.can_sell', false);
        $this->patchJson("$path/demo-tra-dao", ['is_available' => true], $headers)->assertOk();
        $this->getJson('/api/v1/menu-items/demo-tra-dao?branch_id=demo-q1')->assertNotFound();
        $this->getJson($path, ['Authorization' => 'Bearer admin'])->assertForbidden();
        DB::table('users')->where('firebase_uid', 'kitchen')->update(['status' => 'locked']);
        $this->patchJson("$path/demo-tra-dao", ['is_available' => true], $headers)->assertForbidden();
    }
}
