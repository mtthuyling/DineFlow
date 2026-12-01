<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspace_branch_grants', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('role', 10);
            $table->string('branch_id', 50);
            $table->foreign('branch_id')->references('id')->on('branches')->restrictOnDelete();
            $table->primary(['user_id', 'role', 'branch_id']);
        });
        Schema::table('users', fn (Blueprint $t) => $t->boolean('branch_grants_scoped')->default(false));
    }

    public function down(): void
    {
        if (DB::table('workspace_branch_grants')->exists()) {
            throw new RuntimeException('Preserve scoped access grants before rollback.');
        }
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('branch_grants_scoped'));
        Schema::dropIfExists('workspace_branch_grants');
    }
};
