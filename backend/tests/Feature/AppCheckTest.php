<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Kreait\Firebase\AppCheck\DecodedAppCheckToken;
use Kreait\Firebase\AppCheck\VerifyAppCheckTokenResponse;
use Kreait\Firebase\Contract\AppCheck;
use Tests\TestCase;

class AppCheckTest extends TestCase
{
    use RefreshDatabase;

    public function test_monitor_accepts_missing_or_invalid_attestation_and_enforce_rejects_it(): void
    {
        config(['dineflow.app_check_mode' => 'monitor']);
        $this->getJson('/api/v1/branches')->assertOk()->assertHeader('X-DineFlow-AppCheck', 'missing');
        $this->mock(AppCheck::class)->shouldReceive('verifyToken')->with('test-invalid')->andThrow(new \RuntimeException);
        $this->getJson('/api/v1/branches', ['X-Firebase-AppCheck' => 'test-invalid'])
            ->assertOk()->assertHeader('X-DineFlow-AppCheck', 'invalid');
        config(['dineflow.app_check_mode' => 'enforce']);
        $this->getJson('/api/v1/branches')->assertForbidden()->assertJsonPath('code', 'app_check_required');
    }

    public function test_enforce_requires_a_verified_allowlisted_app_in_the_project(): void
    {
        $id = 'test-app';
        $decoded = DecodedAppCheckToken::fromArray([
            'sub' => $id, 'aud' => ['projects/test'], 'exp' => now()->addHour()->timestamp,
            'iat' => now()->timestamp, 'iss' => 'https://firebaseappcheck.googleapis.com/test',
        ]);
        $this->mock(AppCheck::class)->shouldReceive('verifyToken')->with('test-valid')
            ->andReturn(new VerifyAppCheckTokenResponse($id, $decoded));
        config(['dineflow.app_check_mode' => 'enforce', 'dineflow.app_check_app_ids' => [$id]]);
        $this->getJson('/api/v1/branches', ['X-Firebase-AppCheck' => 'test-valid'])->assertOk()
            ->assertHeader('X-DineFlow-AppCheck', 'valid');
        config(['dineflow.app_check_app_ids' => ['other-app']]);
        $this->getJson('/api/v1/branches', ['X-Firebase-AppCheck' => 'test-valid'])->assertForbidden();
    }
}
