<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['customer', 'staff', 'cashier', 'kitchen', 'manager', 'admin'])->nullable()->change();
        });
        // Giữ metadata cũ, bổ sung quyền Staff tương thích cho nhân sự thu ngân/quản lý cũ.
        $ids = DB::table('users')->whereIn('role', ['cashier', 'manager'])->pluck('id')
            ->merge(DB::table('user_roles')->whereIn('role', ['cashier', 'manager'])->pluck('user_id'))->unique();
        foreach ($ids as $id) {
            DB::table('user_roles')->insertOrIgnore(['user_id' => $id, 'role' => 'staff']);
        }
        Schema::table('dining_tables', fn (Blueprint $table) => $table->unsignedInteger('qr_revision')->default(1));
        Schema::table('table_sessions', fn (Blueprint $table) => $table->ulid('payment_lock_id')->nullable());
        Schema::table('orders', fn (Blueprint $table) => $table->foreignId('placed_by')->nullable()->constrained('users')->restrictOnDelete());
        Schema::create('session_participants', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('table_session_id')->constrained('table_sessions')->restrictOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('status', 20)->default('pending');
            $table->char('access_hash', 64)->nullable()->unique();
            $table->text('access_token')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamps();
            $table->unique(['table_session_id', 'user_id']);
        });
        Schema::create('payments', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('table_session_id')->constrained('table_sessions')->restrictOnDelete();
            $table->string('branch_id', 50);
            $table->foreign('branch_id')->references('id')->on('branches')->restrictOnDelete();
            $table->foreignId('requested_by')->constrained('users')->restrictOnDelete();
            $table->string('method', 10);
            $table->string('status', 24)->default('pending');
            $table->unsignedBigInteger('amount');
            $table->unsignedBigInteger('refunded_amount')->default(0);
            $table->string('reference', 25)->unique();
            $table->json('order_ids');
            $table->json('bank_details')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->foreignId('confirmed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });
        Schema::create('payment_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('payment_id')->constrained('payments')->restrictOnDelete();
            $table->string('provider', 30);
            $table->string('external_id', 128);
            $table->string('kind', 12);
            $table->unsignedBigInteger('amount');
            $table->foreignId('verified_by')->constrained('users')->restrictOnDelete();
            $table->string('reason', 300)->nullable();
            $table->timestamps();
            $table->unique(['provider', 'external_id']);
        });
        Schema::create('session_service_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('table_session_id')->constrained('table_sessions')->restrictOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('status', 20)->default('pending');
            $table->string('note', 300);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('session_service_requests');
        Schema::dropIfExists('payment_transactions');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('session_participants');
        Schema::table('orders', function (Blueprint $table) {
            $table->dropForeign(['placed_by']);
            $table->dropColumn('placed_by');
        });
        Schema::table('table_sessions', fn (Blueprint $table) => $table->dropColumn('payment_lock_id'));
        Schema::table('dining_tables', fn (Blueprint $table) => $table->dropColumn('qr_revision'));
        // users.role giữ nullable để rollback không làm mất hồ sơ khách vừa đăng ký.
    }
};
