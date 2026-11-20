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

    public function test_current_firebase_email_verification_is_required_for_a_mapped_user(): void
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

        $this->withToken('test-token')->getJson('/api/v1/auth/me')->assertForbidden();
        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.role', 'customer');
    }
}
