<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ExpandedDemoMenuSeeder extends Seeder
{
    public function run(): void
    {
        abort_unless(app()->environment('local', 'development', 'testing'), 403);
        $this->call(DemoMenuSeeder::class);
        DB::transaction(function (): void {
            $this->addPhoto('demo-tra-dao');
            foreach ([
                ['demo-main', 'Món chính', 1], ['demo-snacks', 'Ăn nhẹ', 2], ['demo-desserts', 'Tráng miệng', 3],
            ] as [$id, $name, $order]) {
                DB::table('categories')->insertOrIgnore(['id' => $id, 'name' => $name, 'display_order' => $order]);
            }
            foreach ([
                ['demo-com-ga', 'demo-main', 'Cơm gà nướng', 65000, 'Gà nướng, cơm nóng, dưa leo và nước sốt.'],
                ['demo-pho-bo', 'demo-main', 'Phở bò', 60000, 'Bánh phở, thịt bò và nước dùng nóng.'],
                ['demo-bun-thit-nuong', 'demo-main', 'Bún thịt nướng', 55000, 'Bún tươi, thịt nướng, rau và nước mắm.'],
                ['demo-mi-xao', 'demo-main', 'Mì xào bò', 70000, 'Mì xào cùng thịt bò và rau củ.'],
                ['demo-ca-ri', 'demo-main', 'Cà ri gà', 75000, 'Gà nấu cà ri với khoai, dùng kèm bánh mì.'],
                ['demo-khoai-tay', 'demo-snacks', 'Khoai tây chiên', 35000, 'Khoai chiên vàng, kèm tương cà.'],
                ['demo-goi-cuon', 'demo-snacks', 'Gỏi cuốn tôm thịt', 45000, 'Hai cuốn tôm thịt, rau tươi và sốt chấm.'],
                ['demo-ca-phe-sua', 'demo-drinks', 'Cà phê sữa đá', 30000, 'Cà phê pha cùng sữa đặc, dùng với đá.'],
                ['demo-nuoc-cam', 'demo-drinks', 'Nước cam', 40000, 'Nước cam dùng lạnh, có thể ghi chú ít đường.'],
                ['demo-flan', 'demo-desserts', 'Bánh flan', 25000, 'Bánh trứng sữa mềm cùng caramel.'],
            ] as [$id, $category, $name, $price, $description]) {
                DB::table('menu_items')->insertOrIgnore([
                    'id' => $id, 'category_id' => $category, 'name' => $name, 'price' => $price,
                    'description' => $description, 'created_at' => now(), 'updated_at' => now(),
                ]);
                $this->addPhoto($id);
                DB::table('branch_menu_items')->insertOrIgnore(['branch_id' => 'demo-q1', 'menu_item_id' => $id]);
            }
        });
    }

    private function addPhoto(string $id): void
    {
        DB::table('menu_items')->where('id', $id)->whereNull('image')->update(['image' => 'menu-photos/'.$id]);
    }
}
