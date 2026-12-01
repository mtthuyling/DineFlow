<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Database\Seeders\DemoMenuSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class RestaurantIsolationTest extends TestCase
{
    public function test_same_identity_and_branch_code_use_only_the_bound_restaurant_database(): void
    {
        $original = DB::getDefaultConnection();
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')->andReturn([
            'uid' => 'shared-fixture', 'email' => 'guest@example.test', 'name' => 'Guest',
        ]);

        try {
            foreach (['north', 'south'] as $restaurant) {
                config(["database.connections.$restaurant" => array_replace(config('database.connections.sqlite'), [
                    'database' => ':memory:', 'url' => null,
                ])]);
                DB::setDefaultConnection($restaurant);
                Artisan::call('migrate', ['--database' => $restaurant, '--force' => true]);
                $this->seed(DemoMenuSeeder::class);
                DB::table('branches')->where('id', 'demo-q1')->update(['name' => $restaurant]);
            }
            DB::setDefaultConnection('north');
            config(['dineflow.restaurant_host' => 'north.test']);
            DB::table('users')->insert([
                'firebase_uid' => 'shared-fixture', 'email' => 'guest@example.test', 'name' => 'North owner',
                'role' => 'admin', 'status' => 'active',
            ]);
            $this->withToken('fixture')->putJson('http://north.test/api/v1/admin/restaurant', ['name' => 'North'])->assertOk();
            $this->getJson('http://south.test/api/v1/branches')->assertNotFound();
            DB::setDefaultConnection('south');
            config(['dineflow.restaurant_host' => 'south.test']);
            $this->getJson('http://south.test/api/v1/auth/me')->assertOk()->assertJsonPath('data.roles', []);
            $this->getJson('http://south.test/api/v1/branches')->assertOk()->assertJsonPath('data.0.name', 'south');
            $this->getJson('http://south.test/api/v1/restaurant')->assertOk()->assertJsonPath('data.name', 'DineFlow');
            $this->putJson('http://south.test/api/v1/admin/restaurant', ['name' => 'North'])->assertForbidden();
        } finally {
            DB::setDefaultConnection($original);
            DB::purge('north');
            DB::purge('south');
        }
    }
}
