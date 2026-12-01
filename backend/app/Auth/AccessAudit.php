<?php

namespace App\Auth;

use Illuminate\Support\Facades\DB;

final class AccessAudit
{
    public static function record(int $actor, int $subject, string $event, array $changes): void
    {
        DB::table('access_audit_events')->insert([
            'actor_id' => $actor,
            'subject_id' => $subject,
            'event' => $event,
            'changes' => json_encode($changes, JSON_THROW_ON_ERROR),
            'created_at' => now(),
        ]);
    }
}
