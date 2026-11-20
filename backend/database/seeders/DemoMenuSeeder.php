<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DemoMenuSeeder extends Seeder
{
    public function run(): void
    {
        abort_unless(app()->environment('local', 'development', 'testing'), 403);
        DB::transaction(function (): void {
            DB::table('branches')->insertOrIgnore([
                'id' => 'demo-q1', 'name' => 'DineFlow Demo — Quận 1',
                'address' => 'Chi nhánh mẫu', 'phone' => '', 'open_hours' => '07:00 - 23:00',
            ]);
            DB::table('categories')->insertOrIgnore([
                'id' => 'demo-drinks', 'name' => 'Đồ uống demo',
            ]);
            DB::table('menu_items')->insertOrIgnore([
                'id' => 'demo-tra-dao', 'category_id' => 'demo-drinks',
                'name' => 'Trà đào (demo)', 'price' => 45000,
                'description' => 'Dữ liệu mẫu dùng để kiểm thử luồng xem thực đơn.',
            ]);
            DB::table('branch_menu_items')->insertOrIgnore([
                'branch_id' => 'demo-q1', 'menu_item_id' => 'demo-tra-dao',
            ]);
        });
    }
}
