import test from 'node:test';
import assert from 'node:assert/strict';
import { authErrorMessage } from '../src/lib/authProfile.ts';
test('Firebase authentication errors do not reveal account existence', () => {
  const invalid = authErrorMessage({ code: 'auth/invalid-credential' });
  assert.equal(authErrorMessage({ code: 'auth/user-not-found' }), invalid);
  assert.equal(authErrorMessage({ code: 'auth/wrong-password' }), invalid);
  assert.match(authErrorMessage({ code: 'auth/network-request-failed' }), /kết nối/);
});
