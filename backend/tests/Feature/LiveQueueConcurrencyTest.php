<?php

namespace Tests\Feature;

use App\Orders\SessionPayment;
use Database\Seeders\DemoMenuSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class LiveQueueConcurrencyTest extends TestCase
{
    public function test_concurrent_http_acceptance_has_unique_numbers_and_retries_keep_the_same_number(): void
    {
        $root = storage_path('framework/testing');
        if (! is_dir($root)) {
            mkdir($root, 0700, true);
        }
        $path = $root.'/queue-concurrency-'.bin2hex(random_bytes(8)).'.sqlite';
        touch($path);
        $previous = config('database.default');
        config([
            'database.default' => 'queue_concurrency',
            'database.connections.queue_concurrency' => array_replace(config('database.connections.sqlite'), [
                'database' => $path, 'url' => null,
            ]),
        ]);
        $processes = [];
        try {
            Artisan::call('migrate', ['--database' => 'queue_concurrency', '--force' => true]);
            $this->seed(DemoMenuSeeder::class);
            $user = DB::table('users')->insertGetId([
                'firebase_uid' => 'concurrent-staff', 'name' => 'Concurrent Staff', 'email' => 'concurrent@example.test',
                'role' => 'staff', 'status' => 'active',
            ]);
            DB::table('user_branches')->insert(['user_id' => $user, 'branch_id' => 'demo-q1']);
            $table = (string) Str::ulid();
            $session = (string) Str::ulid();
            DB::table('dining_tables')->insert(['id' => $table, 'branch_id' => 'demo-q1', 'name' => 'Concurrent', 'capacity' => 4]);
            DB::table('table_sessions')->insert([
                'id' => $session, 'table_id' => $table, 'opened_by' => $user, 'token_hash' => str_repeat('a', 64),
                'opened_at' => now(), 'expires_at' => now()->addDay(),
            ]);
            $ids = [];
            for ($i = 0; $i < 6; $i++) {
                $ids[] = $id = (string) Str::ulid();
                DB::table('orders')->insert([
                    'id' => $id, 'branch_id' => 'demo-q1', 'table_session_id' => $session, 'table_name' => 'Concurrent',
                    'total' => 1, 'idempotency_key' => bin2hex(random_bytes(16)), 'request_hash' => str_repeat('b', 64),
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }
            foreach ([$ids[0], $ids[0], ...array_slice($ids, 1)] as $id) {
                $process = new Process([PHP_BINARY, base_path('tests/Support/queue_accept_request.php'), $path, $id],
                    base_path(), timeout: 40);
                $process->start();
                $processes[] = $process;
            }
            foreach ($processes as $process) {
                $process->wait();
                $this->assertTrue($process->isSuccessful(), $process->getOutput().$process->getErrorOutput());
            }
            $this->assertSame([1, 2, 3, 4, 5, 6], DB::table('orders')->orderBy('queue_number')->pluck('queue_number')->all());
            $this->assertSame(6, (int) DB::table('branch_queue_counters')->value('last_number'));
            DB::table('orders')->whereIn('id', $ids)->update(['status' => 'served']);
            $invoice = app(SessionPayment::class)->request((object) ['id' => $session, 'branch_id' => 'demo-q1', 'user_id' => $user], 'cash');
            for ($i = 0; $i < 3; $i++) {
                $process = new Process([PHP_BINARY, base_path('tests/Support/queue_accept_request.php'), $path, $invoice['id'], 'payment'], base_path(), timeout: 40);
                $process->start();
                $processes[] = $process;
            }
            foreach (array_slice($processes, -3) as $process) {
                $process->wait();
                $this->assertTrue($process->isSuccessful(), $process->getOutput());
            }
            $this->assertDatabaseCount('payment_transactions', 1);
            $this->assertSame(6, DB::table('orders')->where('status', 'paid')->count());
        } finally {
            foreach ($processes as $process) {
                if ($process->isRunning()) {
                    $process->stop();
                }
            }
            DB::purge('queue_concurrency');
            config(['database.default' => $previous]);
            foreach ([$path, $path.'-journal', $path.'-wal', $path.'-shm'] as $file) {
                if (is_file($file)) {
                    unlink($file);
                }
            }
        }
    }
}
