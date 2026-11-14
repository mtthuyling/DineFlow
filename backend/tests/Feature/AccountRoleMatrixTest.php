<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AccountRoleMatrixTest extends TestCase
{
    use RefreshDatabase;

    public static function roles(): array
    {
        return [
            'staff' => ['staff', true, 200, 403, 403],
            'kitchen' => ['kitchen', true, 403, 403, 403],
            'manager' => ['manager', true, 200, 403, 201],
            'admin' => ['admin', false, 200, 200, 201],
            'customer' => ['customer', false, 403, 403, 403],
        ];
    }

    #[DataProvider('roles')]
    public function test_verified_uid_is_mapped_to_database_permissions(
        string $role, bool $assigned, int $ownBranch, int $otherBranch, int $createTable,
    ): void {
        foreach (['test-branch', 'other-branch'] as $branch) {
            DB::table('branches')->insert([
                'id' => $branch, 'name' => $branch, 'address' => '', 'phone' => '', 'open_hours' => '',
            ]);
        }
        $identity = ['uid' => 'matrix-'.$role, 'email' => 'account@example.test', 'name' => 'Test Account'];
        $id = DB::table('users')->insertGetId([
            'firebase_uid' => $identity['uid'], 'name' => $identity['name'], 'email' => $identity['email'],
            'role' => $role,
        ]);
        if ($assigned) {
            DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => 'test-branch']);
        }
        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')
            ->with('matrix-test-token')->andReturn($identity);
        $this->withToken('matrix-test-token');

        $this->getJson('/api/v1/auth/me?role=admin&branch_id=other-branch')
            ->assertOk()->assertJsonPath('data.id', $id)
            ->assertJsonPath('data.role', $role)
            ->assertJsonPath('data.branch_ids', $assigned ? ['test-branch'] : []);
        $this->getJson('/api/v1/branches/test-branch/tables')->assertStatus($ownBranch);
        $this->getJson('/api/v1/branches/other-branch/tables')->assertStatus($otherBranch);
        $this->postJson('/api/v1/branches/test-branch/tables', ['name' => 'Test table', 'capacity' => 4])
            ->assertStatus($createTable);

        DB::table('users')->where('id', $id)->update(['status' => 'locked']);
        $this->getJson('/api/v1/auth/me')->assertForbidden();
        $this->getJson('/api/v1/branches/test-branch/tables')->assertForbidden();
    }
}
