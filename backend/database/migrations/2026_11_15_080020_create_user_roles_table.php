
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_roles', function (Blueprint $table) {
            // Liên kết với tài khoản trong bảng users
            $table->foreignId('user_id')
                ->constrained('users')
                ->cascadeOnDelete();

            // Các vai trò được phép sử dụng
            $table->enum('role', [
                'customer',
                'staff',
                'cashier',
                'kitchen',
                'manager',
                'admin',
            ]);

            // Một tài khoản không được có vai trò trùng lặp
            $table->primary(['user_id', 'role']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_roles');
    }
};
