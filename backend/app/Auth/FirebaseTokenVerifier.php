<?php

namespace App\Auth;

use Kreait\Firebase\Contract\Auth;
use Kreait\Firebase\Exception\Auth\FailedToVerifyToken;
use Kreait\Firebase\Exception\Auth\UserNotFound;
use Kreait\Firebase\Exception\FirebaseException;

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
        abort_if($user->disabled, 403, 'Account access denied.');

        // Kiểm tra thời điểm bắt đầu phiên, kể cả khi ID token vừa được làm mới.
        $authTime = $claims->get('auth_time');
        abort_unless(is_int($authTime), 401, 'Invalid Firebase session.');
        abort_if($authTime < ($user->tokensValidAfterTime?->getTimestamp() ?? 0), 401, 'Firebase session revoked.');
        abort_unless($user->emailVerified, 403, 'Email verification required.');
        abort_unless($user->email !== null && $user->email !== '', 403, 'A verified email is required.');

        return [
            'uid' => $uid,
            'email' => $user->email,
            'name' => $user->displayName ?? '',
        ];
    }
}
