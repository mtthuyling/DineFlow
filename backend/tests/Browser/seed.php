<?php
require dirname(__DIR__, 2).'/vendor/autoload.php';
$app = require dirname(__DIR__, 2).'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$db = realpath((string) config('database.connections.sqlite.database'));
if (getenv('DINEFLOW_BROWSER_FIXTURE') !== '1' || !app()->environment('testing') || config('database.default') !== 'sqlite' || !$db || dirname($db) !== realpath(storage_path('framework/testing')) || !str_starts_with(basename($db), 'browser-')) throw new RuntimeException('Fixture database required.');
Illuminate\Support\Facades\Artisan::call('migrate', ['--force' => true]);
(new Database\Seeders\DemoMenuSeeder)->run();
$identities = json_decode((string) getenv('DINEFLOW_BROWSER_IDENTITIES'), true, flags: JSON_THROW_ON_ERROR);
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
DB::table('branches')->insert(['id' => 'fixture-q3', 'name' => 'DineFlow Fixture — Quận 3', 'address' => 'Fixture only', 'phone' => '', 'open_hours' => '08:00 - 22:00']);
$ids = [];
foreach ($identities as $key => $identity) {
    $role = match ($key) {'admin' => 'admin', 'waiter' => 'staff', 'chef' => 'kitchen', default => null};
    $ids[$key] = DB::table('users')->insertGetId(['firebase_uid' => $identity['uid'], 'email' => $identity['email'], 'name' => $identity['name'], 'role' => $role, 'status' => 'active', 'created_at' => now(), 'updated_at' => now()]);
    if ($role === 'staff' || $role === 'kitchen') {
        DB::table('user_branches')->insert(['user_id' => $ids[$key], 'branch_id' => 'demo-q1']);
        if ($role === 'staff') DB::table('user_branches')->insert(['user_id' => $ids[$key], 'branch_id' => 'fixture-q3']);
    }
}
$tables = [];
foreach (['Bàn 01', 'Bàn 02'] as $name) {
    $id = (string) Str::ulid(); $tables[] = $id;
    DB::table('dining_tables')->insert(['id' => $id, 'branch_id' => 'demo-q1', 'name' => $name, 'capacity' => 4, 'active' => true]);
}
DB::table('menu_items')->where('id', 'demo-tra-dao')->update(['image' => '/api/v1/menu-photos/demo-tra-dao', 'is_best_seller' => true]);
echo json_encode(['users' => $ids, 'tables' => $tables], JSON_THROW_ON_ERROR);
