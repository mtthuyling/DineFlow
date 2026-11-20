<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('table_session_id')->constrained('table_sessions')->restrictOnDelete();
            $table->string('branch_id', 50);
            $table->foreign('branch_id')->references('id')->on('branches')->restrictOnDelete();
            $table->string('table_name', 100);
            $table->string('status', 30)->default('pending_confirm');
            $table->char('currency', 3)->default('VND');
            $table->unsignedBigInteger('total');
            $table->char('idempotency_key', 32);
            $table->char('request_hash', 64);
            $table->timestamps();
            $table->unique(['table_session_id', 'idempotency_key']);
            $table->index(['branch_id', 'status', 'created_at']);
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('order_id')->constrained('orders')->restrictOnDelete();
            $table->string('menu_item_id', 50);
            $table->string('name', 200);
            $table->unsignedTinyInteger('quantity');
            $table->unsignedBigInteger('unit_price');
            $table->unsignedBigInteger('total');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
    }
};
