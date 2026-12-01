<?php

use App\Auth\FirebaseTokenVerifier;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Http\Request;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
$path = realpath($argv[1] ?? '');
$testRoot = realpath(storage_path('framework/testing'));
if ($path === false || $testRoot === false || ! str_starts_with($path, $testRoot.DIRECTORY_SEPARATOR)
    || ! str_ends_with($path, '.sqlite')) {
    exit(2);
}
config([
    'app.env' => 'testing',
    'database.default' => 'queue_concurrency',
    'database.connections.queue_concurrency' => array_replace(config('database.connections.sqlite'), [
        'database' => $path, 'url' => null, 'busy_timeout' => 10000, 'transaction_mode' => 'IMMEDIATE',
    ]),
    'cache.default' => 'array',
    'dineflow.app_check_mode' => 'off',
]);
$app->instance(FirebaseTokenVerifier::class, new class extends FirebaseTokenVerifier
{
    public function __construct() {}

    public function verify(string $token): array
    {
        abort_unless($token === 'concurrent-test', 401);

        return ['uid' => 'concurrent-staff', 'name' => 'Concurrent Staff', 'email' => 'concurrent@example.test'];
    }
});
$payment = ($argv[3] ?? '') === 'payment';
$path = $payment ? '/api/v1/branches/demo-q1/payments/'.$argv[2].'/confirm' : '/api/v1/branches/demo-q1/orders/'.$argv[2].'/receive';
$response = $app->make(Illuminate\Contracts\Http\Kernel::class)->handle(
    Request::create($path, 'POST', $payment ? ['verified' => true] : [], [], [], [
        'HTTP_ACCEPT' => 'application/json', 'HTTP_AUTHORIZATION' => 'Bearer concurrent-test',
    ]),
);
echo $response->getStatusCode();
exit($response->getStatusCode() === 200 ? 0 : 1);
