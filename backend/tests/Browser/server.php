<?php
// Standalone HTTP integration fixture. Never register this router in public/index.php.
require dirname(__DIR__, 2).'/vendor/autoload.php';
$app = require dirname(__DIR__, 2).'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$db = realpath((string) config('database.connections.sqlite.database'));
$folder = realpath(storage_path('framework/testing'));
if (getenv('DINEFLOW_BROWSER_FIXTURE') !== '1' || !app()->environment('testing') || config('database.default') !== 'sqlite' ||
    !$db || !$folder || dirname($db) !== $folder || !str_starts_with(basename($db), 'browser-') ||
    !in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) {http_response_code(503); exit;}
$clock = getenv('DINEFLOW_TEST_CLOCK');
if ($clock && dirname($clock) === $folder && is_file($clock)) Illuminate\Support\Carbon::setTestNow(Carbon\CarbonImmutable::parse(trim(file_get_contents($clock))));
$app->instance(App\Auth\FirebaseTokenVerifier::class, new class extends App\Auth\FirebaseTokenVerifier {
    public function __construct() {}
    public function verify(string $token): array {
        $identities = json_decode((string) getenv('DINEFLOW_BROWSER_IDENTITIES'), true, flags: JSON_THROW_ON_ERROR);
        foreach ($identities as $identity) {
            if (hash_equals($identity['token'], $token)) return ['uid' => $identity['uid'], 'email' => $identity['email'], 'name' => $identity['name']];
        }
        abort(401);
    }
});
$app->handleRequest(Illuminate\Http\Request::capture());
