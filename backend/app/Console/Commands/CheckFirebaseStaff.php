<?php

namespace App\Console\Commands;

use App\Auth\FirebaseTokenVerifier;
use Illuminate\Console\Command;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Kreait\Firebase\Contract\Auth;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class CheckFirebaseStaff extends Command
{
    protected $signature = 'dineflow:check-firebase-staff';

    protected $description = 'Test a verified Firebase staff account against an isolated in-memory Laravel database';

    public function handle(): int
    {
        if (! app()->environment('local', 'testing') || config('dineflow.firebase_project') !== 'dineflow-676d8') {
            $this->error('Run locally with FIREBASE_PROJECT_ID=dineflow-676d8.');

            return self::FAILURE;
        }

        try {
            $settings = $this->webSettings();
            $key = $settings['DINEFLOW_FIREBASE_API_KEY'] ?? null;
            if (($settings['DINEFLOW_FIREBASE_PROJECT_ID'] ?? null) !== config('dineflow.firebase_project') ||
                ! is_string($key) || $key === '') {
                $this->error('Use the existing Firebase Web config in mobile/web-config.json.local.');

                return self::FAILURE;
            }
            $email = trim((string) $this->ask('Firebase test email'));
            $password = $this->secret('Firebase test password', false);
            if (! filter_var($email, FILTER_VALIDATE_EMAIL) || ! is_string($password) || $password === '') {
                $this->error('A test email and password are required.');

                return self::FAILURE;
            }
            // Tắt log trong tiến trình kiểm thử và chỉ in mã HTTP cùng kết quả đã lọc.
            config(['logging.default' => 'null', 'app.debug' => false]);
            $signIn = Http::timeout(20)->asJson()->post(
                'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?'.http_build_query(['key' => $key]),
                ['email' => $email, 'password' => $password, 'returnSecureToken' => true],
            );
            unset($password);
            if (! $signIn->successful()) {
                $this->error('Firebase sign-in failed (HTTP '.$signIn->status().').');

                return self::FAILURE;
            }
            $token = $signIn->json('idToken');
            if (! is_string($token) || $token === '') {
                $this->error('Firebase did not return an ID token.');

                return self::FAILURE;
            }

            $identity = app(FirebaseTokenVerifier::class)->verify($token);
            if (app(Auth::class)->verifyIdToken($token)->claims()->get('email_verified', false) !== true) {
                $this->error('Sign in again to obtain a fresh ID token with email_verified=true.');

                return self::FAILURE;
            }
            if ($identity['uid'] !== $signIn->json('localId')) {
                $this->error('Firebase UID did not match the verified token.');

                return self::FAILURE;
            }
            $this->info('Firebase ID token, ADC lookup and verified email: PASS');
            $this->fixtures($identity);
            $this->checkRoutes($token);
        } catch (HttpResponseException $error) {
            $this->error('Laravel access denied (HTTP '.$error->getResponse()->getStatusCode().').');

            return self::FAILURE;
        } catch (HttpExceptionInterface $error) {
            $this->error('Firebase verification rejected the account (HTTP '.$error->getStatusCode().'). Verify the test email and retry.');

            return self::FAILURE;
        } catch (Throwable) {
            $this->error('Staff smoke failed. Check ADC access, Web config, and PHP pdo_sqlite.');

            return self::FAILURE;
        }

        return self::SUCCESS;
    }

    protected function webSettings(): array
    {
        $path = base_path('../mobile/web-config.json.local');
        if (! is_readable($path)) {
            return [];
        }

        return json_decode(file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
    }

    private function fixtures(array $identity): void
    {
        // Tạo database riêng trong RAM. Không lấy DB_DATABASE hay ghi role vào hệ thống đang chạy.
        config([
            'database.default' => 'staff_smoke',
            'database.connections.staff_smoke' => [
                'driver' => 'sqlite', 'database' => ':memory:', 'foreign_key_constraints' => true,
            ],
            'cache.default' => 'array',
            'dineflow.customer_provisioning' => false,
        ]);
        if ($this->callSilent('migrate', ['--database' => 'staff_smoke']) !== self::SUCCESS) {
            throw new \RuntimeException('In-memory migration failed.');
        }
        DB::table('users')->insert([
            'firebase_uid' => $identity['uid'], 'email' => $identity['email'],
            'name' => 'Firebase Staff Smoke', 'role' => 'staff', 'status' => 'active',
        ]);
        foreach (['b-q1', 'b-q3'] as $branch) {
            DB::table('branches')->insert([
                'id' => $branch, 'name' => $branch, 'address' => '', 'phone' => '', 'open_hours' => '',
            ]);
            DB::table('dining_tables')->insert([
                'id' => (string) Str::ulid(), 'branch_id' => $branch,
                'name' => 'Smoke test table', 'capacity' => 4,
            ]);
        }
        DB::table('user_branches')->insert([
            'user_id' => DB::table('users')->value('id'), 'branch_id' => 'b-q1',
        ]);
    }

    private function checkRoutes(string $token): void
    {
        $me = $this->request('GET', '/api/v1/auth/me', $token, 200);
        if ($me['role'] !== 'staff' || $me['branch_ids'] !== ['b-q1']) {
            throw new \RuntimeException('Unexpected staff scope.');
        }
        $own = '/api/v1/branches/b-q1/tables';
        $other = '/api/v1/branches/b-q3/tables';
        $table = $this->request('GET', $own, $token, 200)[0]['id'];
        $foreignTable = DB::table('dining_tables')->where('branch_id', 'b-q3')->value('id');
        $this->request('GET', $other, $token, 403);
        $this->request('POST', "$other/$foreignTable/sessions", $token, 403);
        $this->request('POST', "$own/$foreignTable/sessions", $token, 404);
        $session = $this->request('POST', "$own/$table/sessions", $token, 201)['id'];
        $this->request('POST', "$own/$table/sessions/$session/close", $token, 200);
        $session = $this->request('POST', "$own/$table/sessions", $token, 201)['id'];
        DB::table('users')->update(['status' => 'locked']);
        $this->request('GET', '/api/v1/auth/me', $token, 403);
        $this->request('POST', "$own/$table/sessions/$session/close", $token, 403);
        if (DB::table('table_sessions')->where('id', $session)->value('closed_at') !== null) {
            throw new \RuntimeException('Locked staff changed a session.');
        }
        $this->info('UID → staff → b-q1, session permissions and locked account: PASS');
    }

    private function request(string $method, string $path, string $token, int $expected): array
    {
        $request = Request::create($path, $method, server: [
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_AUTHORIZATION' => 'Bearer '.$token,
            'REMOTE_ADDR' => '127.0.0.1',
        ]);
        $response = app(Kernel::class)->handle($request);
        if ($response->getStatusCode() !== $expected) {
            $this->error("Staff route returned HTTP {$response->getStatusCode()}, expected $expected.");
            throw new \RuntimeException('Unexpected HTTP status.');
        }

        return json_decode($response->getContent(), true, flags: JSON_THROW_ON_ERROR)['data'] ?? [];
    }
}
