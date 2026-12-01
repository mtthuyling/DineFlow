<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Earlier versions stored managers' branch grants under the staff alias.
        $managers = DB::table('users')->where('role', 'manager')
            ->orWhereIn('id', DB::table('user_roles')->select('user_id')->where('role', 'manager'))
            ->select('id');
        DB::table('workspace_branch_grants')->where('role', 'staff')->whereIn('user_id', $managers)
            ->orderBy('user_id')->orderBy('branch_id')->chunk(200, function ($rows): void {
                DB::table('workspace_branch_grants')->insertOrIgnore($rows->map(fn ($row) => [
                    'user_id' => $row->user_id, 'role' => 'manager', 'branch_id' => $row->branch_id,
                ])->all());
            });
    }

    public function down(): void
    {
        if (DB::table('workspace_branch_grants')->where('role', 'manager')->exists()) {
            throw new RuntimeException('Preserve manager branch grants before reverting this migration.');
        }
    }
};
