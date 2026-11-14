<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->string('status', 20)->default('pending');
            $table->json('options')->nullable();
        });
        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('paid_at')->nullable();
            $table->foreignId('paid_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->index(['branch_id', 'paid_at']);
        });
        foreach (['sizes', 'toppings', 'ingredients'] as $type) {
            Schema::table('menu_item_'.$type, fn (Blueprint $table) => $table->boolean('active')->default(true));
        }
    }

    public function down(): void
    {
        foreach (['sizes', 'toppings', 'ingredients'] as $type) {
            Schema::table('menu_item_'.$type, fn (Blueprint $table) => $table->dropColumn('active'));
        }
        Schema::table('orders', function (Blueprint $table) {
            $table->dropForeign(['paid_by']);
            $table->dropIndex(['branch_id', 'paid_at']);
            $table->dropColumn(['paid_at', 'paid_by']);
        });
        Schema::table('order_items', fn (Blueprint $table) => $table->dropColumn(['status', 'options']));
    }
};
