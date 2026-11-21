<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->date('queue_day')->nullable();
            $table->unsignedInteger('queue_number')->nullable();
            $table->timestamp('queue_entered_at')->nullable();
            $table->timestamp('queue_available_at')->nullable();
            $table->timestamp('queue_ready_at')->nullable();
            $table->unique(['branch_id', 'queue_day', 'queue_number']);
            $table->index(['branch_id', 'queue_ready_at']);
        });
        Schema::create('branch_queue_counters', function (Blueprint $table) {
            $table->string('branch_id', 50);
            $table->foreign('branch_id')->references('id')->on('branches')->restrictOnDelete();
            $table->date('business_day');
            $table->unsignedInteger('last_number')->default(0);
            $table->primary(['branch_id', 'business_day']);
        });
        Schema::create('order_queue_events', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('order_id')->constrained('orders')->restrictOnDelete();
            $table->string('type', 20);
            $table->timestamp('created_at');
            $table->unique(['order_id', 'type']);
        });
        Schema::create('order_push_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('order_id')->constrained('orders')->restrictOnDelete();
            $table->string('token_hash', 64);
            $table->text('token');
            $table->timestamps();
            $table->unique(['order_id', 'token_hash']);
        });
        Schema::create('order_push_deliveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('order_queue_events')->restrictOnDelete();
            $table->foreignId('subscription_id')->constrained('order_push_subscriptions')->restrictOnDelete();
            $table->string('status', 20)->default('pending');
            $table->timestamp('attempted_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->unique(['event_id', 'subscription_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_push_deliveries');
        Schema::dropIfExists('order_push_subscriptions');
        Schema::dropIfExists('order_queue_events');
        Schema::dropIfExists('branch_queue_counters');
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique(['branch_id', 'queue_day', 'queue_number']);
            $table->dropIndex(['branch_id', 'queue_ready_at']);
            $table->dropColumn(['queue_day', 'queue_number', 'queue_entered_at', 'queue_available_at', 'queue_ready_at']);
        });
    }
};
