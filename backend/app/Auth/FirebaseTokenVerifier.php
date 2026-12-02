<?php

namespace App\Auth;

use Kreait\Firebase\Contract\Auth;
use Kreait\Firebase\Exception\Auth\FailedToVerifyToken;
use Kreait\Firebase\Exception\Auth\UserNotFound;
use Kreait\Firebase\Exception\FirebaseException;
use Illuminate\Support\Facades\DB;

class FirebaseTokenVerifier
{
    public function __construct(private Auth $auth) {}

    public function verify(string $token): array
    {
        try {
            $claims = $this->auth->verifyIdToken($token)->claims();
        } catch (FailedToVerifyToken) {
            abort(401, 'Invalid or expired Firebase session.');
        } catch (FirebaseException) {
            abort(503, 'Firebase identity verification is unavailable.');
        }

        $uid = $claims->get('sub');
        abort_unless(is_string($uid) && $uid !== '' && strlen($uid) <= 128, 401);
        try {
            $user = $this->auth->getUser($uid);
        } catch (UserNotFound) {
            abort(401, 'Invalid or expired Firebase session.');
        } catch (FirebaseException) {
            abort(503, 'Firebase identity verification is unavailable.');
        }
        if ($user->disabled) {
            AccountDenial::FirebaseDisabled->reject();
        }

        // Kiểm tra thời điểm bắt đầu phiên, kể cả khi ID token vừa được làm mới.
        $authTime = $claims->get('auth_time');
        abort_unless(is_int($authTime), 401, 'Invalid Firebase session.');
        abort_if($authTime < ($user->tokensValidAfterTime?->getTimestamp() ?? 0), 401, 'Firebase session revoked.');
        if ($user->email === null || $user->email === '') {
            AccountDenial::EmailUnverified->reject();
        }
        // Existing accounts were provisioned/imported by Firebase UID. Do not add a
        // new email-verification barrier to their established login flow.
        // A matching email, requested role or client flag never provisions access.
        if (! $user->emailVerified && ! DB::table('users')->where('firebase_uid', $uid)->exists()) {
            AccountDenial::EmailUnverified->reject();
        }

        return [
            'uid' => $uid,
            'email' => $user->email,
            'name' => $user->displayName ?? '',
        ];
    }
}
