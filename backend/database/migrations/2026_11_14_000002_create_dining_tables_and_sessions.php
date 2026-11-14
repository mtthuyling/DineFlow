<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dining_tables', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('branch_id', 50);
            $table->foreign('branch_id')->references('id')->on('branches')->restrictOnDelete();
            $table->string('name', 100);
            $table->unsignedTinyInteger('capacity');
            $table->boolean('active')->default(true);
            $table->timestamps();
            $table->unique(['branch_id', 'name']);
        });

        Schema::create('table_sessions', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('table_id')->constrained('dining_tables')->restrictOnDelete();
            $table->foreignId('opened_by')->constrained('users')->restrictOnDelete();
            $table->char('token_hash', 64)->unique();
            $table->timestamp('opened_at');
            $table->timestamp('expires_at');
            $table->timestamp('closed_at')->nullable();
            $table->index(['table_id', 'closed_at', 'expires_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('table_sessions');
        Schema::dropIfExists('dining_tables');
    }
};
