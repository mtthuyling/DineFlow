<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Kreait\Firebase\Auth\UserRecord;
use Kreait\Firebase\Contract\Auth;
use Kreait\Firebase\Exception\Auth\FailedToVerifyToken;
use Lcobucci\JWT\Token\DataSet;
use Lcobucci\JWT\UnencryptedToken;
use Tests\TestCase;

class FirebaseAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_invalid_token_is_unauthorized(): void
    {
        $this->mock(Auth::class)->shouldReceive('verifyIdToken')
            ->with('invalid-token')->andThrow(new FailedToVerifyToken('Invalid test signature'));

        $this->withToken('invalid-token')->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_revoked_or_disabled_firebase_identity_cannot_access_backend(): void
    {
        $token = $this->mock(UnencryptedToken::class);
        $token->shouldReceive('claims')->andReturn(new DataSet([
            'sub' => 'firebase-uid', 'auth_time' => 1700000000,
        ], ''));

        $auth = $this->mock(Auth::class);
        $auth->shouldReceive('verifyIdToken')->with('test-token')->andReturn($token);

        $auth->shouldReceive('getUser')->with('firebase-uid')->andReturn(
            UserRecord::fromResponseData([
                'localId' => 'firebase-uid', 'disabled' => false, 'createdAt' => '1699999999000',
                'validSince' => '1700000001',
            ]),
            UserRecord::fromResponseData([
                'localId' => 'firebase-uid', 'disabled' => true, 'createdAt' => '1699999999000',
            ]),
        );
        $this->withToken('test-token')->getJson('/api/v1/auth/me')->assertUnauthorized();
        $this->withToken('test-token')->getJson('/api/v1/auth/me')->assertForbidden();
    }

    public function test_existing_customer_keeps_login_access_without_new_email_verification_barrier(): void
    {
        DB::table('users')->insert([
            'firebase_uid' => 'verify-user', 'name' => 'Test', 'email' => 'user@example.test', 'role' => 'customer',
        ]);
        $token = $this->mock(UnencryptedToken::class);
        $token->shouldReceive('claims')->andReturn(new DataSet([
            'sub' => 'verify-user', 'auth_time' => 1700000000, 'email_verified' => true,
        ], ''));
        $auth = $this->mock(Auth::class);
        $auth->shouldReceive('verifyIdToken')->with('test-token')->andReturn($token);
        $record = ['localId' => 'verify-user', 'email' => 'user@example.test', 'createdAt' => '1699999999000'];
        $auth->shouldReceive('getUser')->with('verify-user')->andReturn(
            UserRecord::fromResponseData($record + ['emailVerified' => false]),
            UserRecord::fromResponseData($record + ['emailVerified' => true]),
        );

        $this->withToken('test-token')->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.role', null);
        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.role', null);
    }

    public function test_unverified_new_uid_cannot_claim_an_existing_admin_by_email_or_provision_a_profile(): void
    {
        DB::table('users')->insert([
            'firebase_uid' => 'real-admin', 'name' => 'Admin', 'email' => 'admin@dineflow.vn', 'role' => 'admin',
        ]);
        $token = $this->mock(UnencryptedToken::class);
        $token->shouldReceive('claims')->andReturn(new DataSet(['sub' => 'different-uid', 'auth_time' => 1700000000], ''));
        $auth = $this->mock(Auth::class);
        $auth->shouldReceive('verifyIdToken')->with('test-token')->andReturn($token);
        $auth->shouldReceive('getUser')->with('different-uid')->andReturn(UserRecord::fromResponseData([
            'localId' => 'different-uid', 'email' => 'admin@dineflow.vn', 'emailVerified' => false, 'createdAt' => '1699999999000',
        ]));
        $this->withToken('test-token')->getJson('/api/v1/auth/me')->assertForbidden()->assertJsonPath('code', 'email_unverified');
        $this->assertDatabaseMissing('users', ['firebase_uid' => 'different-uid']);
    }

    public static function existingRoles(): array
    {
        return array_map(fn ($role) => [$role], ['admin', 'staff', 'kitchen', 'manager', 'customer']);
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('existingRoles')]
    public function test_existing_account_can_login_but_locked_account_is_still_denied(string $role): void
    {
        $id = DB::table('users')->insertGetId([
            'firebase_uid' => 'real-admin', 'name' => 'Admin', 'email' => 'admin@dineflow.vn', 'role' => $role,
        ]);
        $token = $this->mock(UnencryptedToken::class);
        $token->shouldReceive('claims')->andReturn(new DataSet(['sub' => 'real-admin', 'auth_time' => 1700000000], ''));
        $auth = $this->mock(Auth::class);
        $auth->shouldReceive('verifyIdToken')->with('test-token')->andReturn($token);
        $auth->shouldReceive('getUser')->with('real-admin')->andReturn(UserRecord::fromResponseData([
            'localId' => 'real-admin', 'email' => 'admin@dineflow.vn', 'emailVerified' => false, 'createdAt' => '1699999999000',
        ]));
        $this->withToken('test-token')->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.role', $role === 'customer' ? null : $role);
        DB::table('users')->where('id', $id)->update(['status' => 'locked']);
        $this->getJson('/api/v1/auth/me')->assertForbidden()->assertJsonPath('code', 'account_locked');
    }
}
