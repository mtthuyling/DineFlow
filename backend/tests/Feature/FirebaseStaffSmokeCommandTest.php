<?php

namespace Tests\Feature;

use App\Auth\FirebaseTokenVerifier;
use App\Console\Commands\CheckFirebaseStaff;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Kreait\Firebase\Contract\Auth;
use Lcobucci\JWT\Token\DataSet;
use Lcobucci\JWT\UnencryptedToken;
use Tests\TestCase;

class FirebaseStaffSmokeCommandTest extends TestCase
{
    public function test_smoke_command_checks_staff_scope_in_memory(): void
    {
        config(['dineflow.firebase_project' => 'dineflow-676d8']);
        $this->app->instance(CheckFirebaseStaff::class, new class extends CheckFirebaseStaff
        {
            protected function webSettings(): array
            {
                return [
                    'DINEFLOW_FIREBASE_PROJECT_ID' => 'dineflow-676d8',
                    'DINEFLOW_FIREBASE_API_KEY' => 'fixture-web-key',
                ];
            }
        });
        Http::preventStrayRequests();
        Http::fake(['https://identitytoolkit.googleapis.com/*' => Http::response([
            'idToken' => 'fixture-token', 'localId' => 'staff-fixture',
        ])]);

        $this->mock(FirebaseTokenVerifier::class)->shouldReceive('verify')
            ->with('fixture-token')->andReturn([
                'uid' => 'staff-fixture', 'email' => 'staff@example.test', 'name' => 'Staff fixture',
            ]);
        $jwt = $this->mock(UnencryptedToken::class);
        $jwt->shouldReceive('claims')->andReturn(new DataSet(['email_verified' => true], ''));
        $this->mock(Auth::class)->shouldReceive('verifyIdToken')->with('fixture-token')->andReturn($jwt);

        $this->artisan('dineflow:check-firebase-staff')
            ->expectsQuestion('Firebase test email', 'staff@example.test')
            ->expectsQuestion('Firebase test password', 'fixture-password')
            ->expectsOutput('Firebase ID token, ADC lookup and verified email: PASS')
            ->expectsOutput('UID → staff → b-q1, session permissions and locked account: PASS')
            ->assertSuccessful();
        $this->assertSame(':memory:', DB::connection('staff_smoke')->getDatabaseName());
    }
}
