import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apiProfile, availableWorkspace, resolveWorkspace} from '../src/lib/apiProfile.ts';
const identity = {uid: 'uid-firebase', email: 'linh@test.example', displayName: 'Linh'};
const data = {id: 4, status: 'active', role: 'staff', roles: ['staff', 'kitchen'], assigned_roles: ['staff', 'kitchen'], role_branch_ids: {staff: ['q1'], kitchen: ['q3']}};
test('Laravel scopes are retained independently per workspace and identity cannot be replaced', () => {
  const user = apiProfile(identity, {...data, uid: 'attacker'});
  assert.equal(user.id, identity.uid); assert.equal(user.accountId, 4);
  assert.deepEqual(user.roleBranchIds, {staff: ['q1'], kitchen: ['q3']});
  assert.equal(availableWorkspace(user, 'admin'), false);
  assert.equal(resolveWorkspace(user, 'kitchen'), 'kitchen');
});
test('revoked and expired roles cannot be restored from saved workspace', () => {
  const user = apiProfile(identity, {...data, roles: ['staff'], role_branch_ids: {staff: ['q1']}});
  assert.equal(resolveWorkspace(user, 'kitchen'), 'staff');
  const revoked = apiProfile(identity, {...data, role: null, roles: [], role_branch_ids: {}});
  assert.equal(resolveWorkspace(revoked, 'admin'), 'customer');
});
test('Admin only receives explicitly granted operational workspaces', () => {
  const user = apiProfile(identity, {...data, role: 'admin', roles: ['admin'], role_branch_ids: {}});
  assert.equal(availableWorkspace(user, 'admin'), true); assert.equal(availableWorkspace(user, 'staff'), false); assert.equal(availableWorkspace(user, 'kitchen'), false);
});
test('locked, malformed and unknown role profiles fail closed', () => {
  for (const overrides of [{status: 'locked'}, {roles: ['superadmin']}, {role: 'admin'}, {role_branch_ids: {staff: ['']}}, {role_branch_ids: []}]) assert.throws(() => apiProfile(identity, {...data, ...overrides}));
});
