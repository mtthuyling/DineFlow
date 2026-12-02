<?php

namespace App\Orders;

use App\Auth\EmployeeRoles;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

class TableParticipation
{
    public function join(array $identity, string $branch, string $code): array
    {
        $user = EmployeeRoles::identityUser($identity);
        $sessionId = null;
        $table = TableQr::table($code, $branch);
        if ($table === null) {
            // QR phiên cũ chỉ có thể xin vào chính phiên còn hoạt động.
            $sessionId = TableQr::sessionId($code, $branch);
            $session = DB::table('table_sessions')->where('id', $sessionId)->whereNull('closed_at')
                ->where('expires_at', '>', now())->first();
            $table = $session === null ? null : DB::table('dining_tables')->where('id', $session->table_id)->where('branch_id', $branch)->first();
        }
        abort_unless($table !== null && $table->active, 404, 'Table QR is invalid.');

        return DB::transaction(function () use ($user, $table, $branch, $sessionId, $code): array {
            app(LiveOrderQueue::class)->lockBranch($branch);
            $fresh = DB::table('dining_tables')->where('id', $table->id)->lockForUpdate()->first();
            abort_unless($fresh && $fresh->active && ($sessionId !== null || hash_equals(TableQr::forTable($fresh), $code)), 404);
            abort_unless(DB::table('branches')->where('id', $branch)->where('status', 'open')->exists(), 409);
            $session = DB::table('table_sessions')->where('table_id', $table->id)
                ->whereNull('closed_at')->where('expires_at', '>', now())->lockForUpdate()->first();
            abort_if($session === null || ($sessionId !== null && $session->id !== $sessionId), 409, 'Staff must open this table first.');
            $query = DB::table('session_participants')->where('table_session_id', $session->id)->where('user_id', $user->id);
            $participant = (clone $query)->first();
            if ($participant === null) {
                $roles = EmployeeRoles::forUser($user);
                $scopes = EmployeeRoles::scopes($user);
                $staff = (in_array('staff', $roles, true) && in_array($branch, $scopes['staff'] ?? [], true)) ||
                    (in_array('manager', $roles, true) && in_array($branch, $scopes['manager'] ?? [], true));
                $id = DB::table('session_participants')->insertGetId([
                    'user_id' => $user->id, 'table_session_id' => $session->id,
                    'status' => $staff ? 'approved' : 'pending',
                    'approved_by' => $staff ? $user->id : null, 'created_at' => now(), 'updated_at' => now(),
                ]);
                $participant = DB::table('session_participants')->find($id);
            }
            abort_if($participant->status === 'revoked', 403, 'Participation was declined.');
            if ($participant->status === 'approved' && $participant->access_token === null) {
                $token = 'pa1.'.bin2hex(random_bytes(32));
                $query->update(['access_hash' => hash('sha256', $token), 'access_token' => Crypt::encryptString($token)]);
                $participant = (clone $query)->first();
            }

            return ['id' => $participant->id, 'status' => $participant->status,
                'branch_id' => $branch, 'table_name' => $table->name,
                'code' => $participant->status === 'approved' ? Crypt::decryptString($participant->access_token) : null];
        }, 5);
    }

    public function resolve(Request $request): object
    {
        $identity = $request->attributes->get('firebase_identity');
        $user = EmployeeRoles::identityUser($identity);
        $code = $request->header('X-Table-Session');
        abort_unless(is_string($code) && preg_match('/\Apa1\.[a-f0-9]{64}\z/', $code), 403, 'Join the table first.');
        $row = DB::table('session_participants as participant')
            ->join('table_sessions as session', 'session.id', '=', 'participant.table_session_id')
            ->join('dining_tables as dining', 'dining.id', '=', 'session.table_id')
            ->where('participant.access_hash', hash('sha256', $code))->where('participant.user_id', $user->id)
            ->where('participant.status', 'approved')
            ->select('participant.id as participant_id', 'participant.user_id', 'session.*',
                'dining.branch_id', 'dining.name as table_name')->first();
        abort_if($row === null, 403, 'Table participation required.');
        $request->attributes->set('table_participant', $row);
        $request->attributes->set('order_session_code', TableQr::issue($row->id, $row->branch_id));

        return $row;
    }
}
