<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class FirebaseProfileImportTest extends TestCase
{
    use RefreshDatabase;

    public function test_preview_and_import_preserve_legacy_branch_and_lock(): void
    {
        DB::table('branches')->insert([
            'id' => 'b-q1', 'name' => 'Quận 1', 'address' => '', 'phone' => '', 'open_hours' => '',
        ]);

        $file = tempnam(storage_path('framework/testing'), 'profile-');
        file_put_contents($file, json_encode([[
            'uid' => 'legacy-uid', 'name' => 'Bếp', 'email' => 'cook@example.test',
            'role' => 'kitchen', 'status' => 'locked', 'branchId' => 'b-q1',
        ]], JSON_THROW_ON_ERROR));

        try {
            $this->artisan('dineflow:import-firebase-profiles', ['file' => $file])->assertSuccessful();
            $this->assertDatabaseCount('users', 0);

            $this->artisan('dineflow:import-firebase-profiles', ['file' => $file, '--apply' => true])->assertSuccessful();
            $this->assertDatabaseHas('users', [
                'firebase_uid' => 'legacy-uid', 'role' => 'kitchen', 'status' => 'locked',
            ]);
            $this->assertDatabaseHas('user_branches', ['branch_id' => 'b-q1']);
            $this->artisan('dineflow:import-firebase-profiles', ['file' => $file, '--apply' => true])->assertFailed();
            $this->assertDatabaseCount('users', 1);
        } finally {
            unlink($file);
        }
    }
}
