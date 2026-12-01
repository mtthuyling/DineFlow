<?php

namespace App\Orders;

use Illuminate\Support\Facades\DB;

final class TableQr
{
    public static function forTable(object $table): string
    {
        return 'tqr1.'.$table->id.'.'.hash_hmac('sha256',
            "dineflow/table/v1\n".$table->branch_id."\n".$table->id."\n".$table->qr_revision, self::key());
    }

    public static function table(string $code, string $branch): ?object
    {
        if (! preg_match('/\Atqr1\.([0-7][0-9A-HJKMNP-TV-Z]{25})\.[a-f0-9]{64}\z/', $code, $matches)) {
            return null;
        }
        $table = DB::table('dining_tables')->where('id', $matches[1])->where('branch_id', $branch)->first();

        return $table !== null && hash_equals(self::forTable($table), $code) ? $table : null;
    }

    private static function key(): string
    {
        $key = config('app.key');
        abort_unless(is_string($key) && $key !== '', 503, 'Table QR is unavailable.');

        return $key;
    }

    public static function issue(string $session, string $branch): string
    {
        $key = config('app.key');
        abort_unless(is_string($key) && $key !== '', 503, 'Table QR is unavailable.');

        return 'qr1.'.$session.'.'.hash_hmac('sha256', "dineflow/table-qr/v1\n".$branch."\n".$session, $key);
    }

    public static function sessionId(string $code, string $branch): ?string
    {
        if (! preg_match('/\Aqr1\.([0-7][0-9A-HJKMNP-TV-Z]{25})\.[a-f0-9]{64}\z/', $code, $matches)) {
            return null;
        }

        return hash_equals(self::issue($matches[1], $branch), $code) ? $matches[1] : null;
    }
}
