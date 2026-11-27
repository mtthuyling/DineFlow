import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  authErrorMessage, canOpenWorkspace, loginWorkspace, matchesLoginRole,
  profileToUser, restoreWorkspace, workspaceBranch,
} from '../src/lib/authProfile.ts';

const identity = { uid: 'firebase-uid', email: 'user@example.com', displayName: null };

test('An authenticated user without a staff profile is only a customer', () => {
  assert.equal(profileToUser(identity, undefined).role, 'customer');
  assert.equal(matchesLoginRole(profileToUser(identity, undefined).role, 'admin'), false);
});
test('An active Firestore profile supplies identity and assigned branch', () => {
  const user = profileToUser(identity, { role: 'staff', status: 'active', branchId: 'b-q1', name: 'Linh', phone: '0123456789', id: 'spoofed', email: 'spoofed' });
  assert.equal(user.id, identity.uid);
  assert.equal(user.email, identity.email);
  assert.equal(user.name, 'Linh');
  assert.equal(user.branchId, 'b-q1');
  assert.equal(user.role, 'staff');
});
test('Only the assigned role can enter a restaurant area', () => {
  for (const actual of ['customer', 'staff', 'kitchen', 'admin', 'manager'] as const) {
    for (const selected of ['customer', 'staff', 'kitchen', 'admin'] as const) {
      assert.equal(matchesLoginRole(actual, selected), actual === selected || (actual === 'manager' && selected === 'admin'));
    }
  }
});
test('An Admin can choose an explicitly granted workspace using the same UID', () => {
  const user = profileToUser(identity, {
    role: 'admin', roles: ['staff', 'kitchen', 'customer'], branchId: 'b-q1', status: 'active',
  });

  for (const workspace of ['admin', 'staff', 'kitchen', 'customer'] as const) {
    assert.equal(loginWorkspace(user, workspace), workspace);
    assert.equal(restoreWorkspace(user, workspace), workspace);
    assert.equal(canOpenWorkspace(user, workspace), true);
  }
  assert.equal(user.id, identity.uid);
  assert.equal(user.role, 'admin');
  assert.equal(workspaceBranch(user, 'admin', 'b-q2'), 'b-q2');
  assert.equal(workspaceBranch(user, 'staff', 'b-q2'), 'b-q1');
  assert.equal(workspaceBranch(user, 'kitchen', 'b-q2'), 'b-q1');
});
test('An Admin login only opens a granted workspace with a valid branch', () => {
  const user = profileToUser(identity, { role: 'admin', roles: ['staff'], status: 'active' });

  for (const role of ['staff', 'kitchen', 'customer'] as const) {
    assert.equal(loginWorkspace(user, role), undefined);
    assert.equal(restoreWorkspace(user, role), 'admin');
  }
  assert.equal(canOpenWorkspace(user, 'staff'), false);
  assert.equal(canOpenWorkspace(user, 'kitchen'), false);
  assert.equal(canOpenWorkspace(null, 'customer'), true);
});
test('Locked and incomplete restaurant profiles fail closed', () => {
  for (const profile of [
    { role: 'admin', status: 'locked' },
    { role: 'customer', status: 'locked' },
    { role: 'admin' },
    { role: 'staff', status: 'active' },
    { role: 'kitchen', status: 'active', branchId: 42 },
    { role: 'superuser', status: 'active' },
    { role: ['admin'], status: 'active' },
    { role: 'staff', status: 'active', branchId: '' },
  ]) assert.throws(() => profileToUser(identity, profile));
});
test('Authentication errors do not reveal whether an account exists', () => {
  const message = authErrorMessage({ code: 'auth/invalid-credential' });
  assert.equal(authErrorMessage({ code: 'auth/user-not-found' }), message);
  assert.equal(authErrorMessage({ code: 'auth/wrong-password' }), message);
  assert.ok(!authErrorMessage({ code: 'unavailable', message: 'private internal details' }).includes('private'));
});
