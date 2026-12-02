interface VerificationIdentity {
  emailVerified: boolean;
  reload(): Promise<void>;
  getIdToken(forceRefresh?: boolean): Promise<string>;
}

// Firebase persistence can still contain the value from before email verification.
export async function syncEmailVerification(identity: VerificationIdentity): Promise<boolean> {
  if (identity.emailVerified) return true;
  await identity.reload();
  if (!identity.emailVerified) return false;
  await identity.getIdToken(true);
  return true;
}
