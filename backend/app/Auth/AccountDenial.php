<?php

namespace App\Auth;

enum AccountDenial: string
{
    case ProfileMissing = 'profile_missing';
    case Locked = 'account_locked';
    case BranchUnassigned = 'branch_unassigned';
    case FirebaseDisabled = 'firebase_disabled';
    case EmailUnverified = 'email_unverified';
    case RoleNotGranted = 'role_not_granted';

    public function reject(): never
    {
        abort(response()->json(['message' => 'Account access denied.', 'code' => $this->value], 403)
            ->header('Cache-Control', 'no-store'));
    }
}
