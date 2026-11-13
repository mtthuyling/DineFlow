<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('branches', function (Blueprint $table) {
            $table->string('id', 50)->primary();
            $table->string('name', 150);
            $table->string('address');
            $table->string('phone', 20);
            $table->string('open_hours', 30);
            $table->enum('status', ['open', 'closed', 'maintenance'])->default('open');
            $table->timestamps();
        });

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $uid = $table->string('firebase_uid', 128)->unique();
            if (Schema::getConnection()->getDriverName() === 'mysql') {
                $uid->collation('utf8mb4_bin');
            }
            $table->string('name', 150);
            $table->string('email', 254);
            $table->enum('role', ['customer', 'staff', 'cashier', 'kitchen', 'manager', 'admin']);
            $table->enum('status', ['active', 'locked'])->default('active');
            $table->timestamps();
        });

        Schema::create('user_branches', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('branch_id', 50);
            $table->foreign('branch_id')->references('id')->on('branches')->restrictOnDelete();
            $table->primary(['user_id', 'branch_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_branches');
        Schema::dropIfExists('users');
        Schema::dropIfExists('branches');
    }
};
