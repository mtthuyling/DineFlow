<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $t): void {
            $t->id();
            $t->string('code', 20)->unique();
            $t->string('name', 80);
        });
        Schema::create('permissions', function (Blueprint $t): void {
            $t->id();
            $t->string('code', 40)->unique();
            $t->string('description', 150);
        });
        Schema::create('role_permissions', function (Blueprint $t): void {
            $t->foreignId('role_id')->constrained()->restrictOnDelete();
            $t->foreignId('permission_id')->constrained()->restrictOnDelete();
            $t->primary(['role_id', 'permission_id']);
        });
        foreach (['workspace_branch_grants', 'user_roles'] as $name) {
            Schema::table($name, function (Blueprint $t): void {
                $t->timestamp('starts_at')->nullable();
                $t->timestamp('expires_at')->nullable();
                $t->foreignId('assigned_by')->nullable()->constrained('users')->restrictOnDelete();
                $t->timestamp('assigned_at')->nullable();
            });
        }
        $map = [
            'admin' => ['TableRead', 'TableConfigure', 'OrderReview', 'RestaurantManage', 'Personnel', 'Revenue'],
            'staff' => ['TableRead', 'TableService', 'OrderReceive', 'Payment'],
            'kitchen' => ['Kitchen'],
            'manager' => ['TableRead', 'TableConfigure', 'TableService', 'OrderReceive', 'OrderReview', 'Payment', 'Kitchen', 'Revenue'],
        ];
        foreach (array_unique(array_merge(...array_values($map))) as $permission) {
            DB::table('permissions')->insert(['code' => $permission, 'description' => $permission]);
        }
        foreach ($map as $role => $permissions) {
            $id = DB::table('roles')->insertGetId(['code' => $role, 'name' => ['admin' => 'Admin', 'staff' => 'Phục vụ', 'kitchen' => 'Bếp', 'manager' => 'Quản lý'][$role]]);
            foreach ($permissions as $permission) {
                DB::table('role_permissions')->insert(['role_id' => $id, 'permission_id' => DB::table('permissions')->where('code', $permission)->value('id')]);
            }
        }
        // Preserve existing explicit Admin identities; do not invent Staff/Kitchen grants for them.
        DB::table('users')->where('role', 'admin')->orderBy('id')->chunkById(200, function ($users): void {
            foreach ($users as $user) {
                DB::table('user_roles')->insertOrIgnore(['user_id' => $user->id, 'role' => 'admin']);
            }
        });
    }

    public function down(): void
    {
        // Metadata must be exported before any destructive rollback once timed grants have been used.
        foreach (['workspace_branch_grants', 'user_roles'] as $name) {
            if (DB::table($name)->whereNotNull('assigned_at')->orWhereNotNull('expires_at')->orWhereNotNull('starts_at')->exists()) {
                throw new RuntimeException('Export timed role assignments before reverting this migration.');
            }
        }
        Schema::dropIfExists('role_permissions');
        Schema::dropIfExists('permissions');
        Schema::dropIfExists('roles');
        foreach (['workspace_branch_grants', 'user_roles'] as $name) {
            Schema::table($name, function (Blueprint $t): void {
                $t->dropConstrainedForeignId('assigned_by');
                $t->dropColumn(['starts_at', 'expires_at', 'assigned_at']);
            });
        }
    }
};
