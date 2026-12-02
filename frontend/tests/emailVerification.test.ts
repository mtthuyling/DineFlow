import test from 'node:test';
import assert from 'node:assert/strict';
import { syncEmailVerification } from '../src/lib/emailVerification.ts';

test('persisted unverified identity is reloaded and token refreshed after verification elsewhere', async () => {
  const calls: string[] = [];
  const identity = {
    emailVerified: false,
    async reload() { calls.push('reload'); this.emailVerified = true; },
    async getIdToken(force?: boolean) { calls.push(`token:${force}`); return 'fresh'; },
  };
  assert.equal(await syncEmailVerification(identity), true);
  assert.deepEqual(calls, ['reload', 'token:true']);
});

test('Firebase verification sync preserves false so Laravel can decide existing-account access', async () => {
  let refreshed = false;
  assert.equal(await syncEmailVerification({
    emailVerified: false,
    async reload() {},
    async getIdToken() { refreshed = true; return ''; },
  }), false);
  assert.equal(refreshed, false);
});
