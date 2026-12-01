import type { User, UserRole } from '../types/index.ts';
const employeeRoles = new Set(['staff', 'kitchen', 'manager', 'admin']);
function role(value: unknown): UserRole {
  if (value === 'cashier') return 'staff';
  if (typeof value !== 'string' || !employeeRoles.has(value))
    throw new Error('Vai trò API không hợp lệ.');
  return value as UserRole;
}
export function apiProfile(
  identity: { uid: string; email: string | null; displayName: string | null },
  data: Record<string, unknown>,
): User {
  if (data.status !== 'active') throw new Error('Tài khoản đã khóa hoặc chưa hoạt động.');
  if (!Number.isSafeInteger(data.id) || !Array.isArray(data.roles))
    throw new Error('Hồ sơ Laravel không hợp lệ.');
  const roles = [...new Set(data.roles.map(role))];
  const scopes = data.role_branch_ids;
  if (!scopes || typeof scopes !== 'object' || Array.isArray(scopes))
    throw new Error('Thiếu phạm vi chi nhánh.');
  const roleBranchIds: User['roleBranchIds'] = {};
  for (const [key, value] of Object.entries(scopes)) {
    if (!Array.isArray(value) || value.some((id) => typeof id !== 'string' || !id.trim()))
      throw new Error('Phạm vi chi nhánh không hợp lệ.');
    roleBranchIds[role(key)] = [...new Set(value as string[])];
  }
  const primary = data.role == null ? (roles[0] ?? 'customer') : role(data.role);
  if (primary !== 'customer' && !roles.includes(primary))
    throw new Error('Vai trò chính không còn hiệu lực.');
  return {
    id: identity.uid,
    accountId: data.id as number,
    email: identity.email ?? '',
    name: identity.displayName || identity.email?.split('@')[0] || 'Thành viên',
    phone: '',
    role: primary,
    roles: roles.length ? roles : ['customer'],
    status: 'active',
    roleBranchIds,
    branchId: primary === 'customer' ? undefined : roleBranchIds[primary]?.[0],
    assignedRoles: Array.isArray(data.assigned_roles) ? data.assigned_roles.map(role) : roles,
    assignments: data.assignments as User['assignments'],
    workspacePermissions: data.workspace_permissions as User['workspacePermissions'],
  };
}
export function availableWorkspace(user: User, desired: UserRole): boolean {
  return (
    desired === 'customer' ||
    (!!user.roles?.includes(desired) &&
      (desired === 'admin' || !!user.roleBranchIds?.[desired]?.length))
  );
}
export function resolveWorkspace(user: User, requested: string | null): UserRole {
  if (requested && availableWorkspace(user, requested as UserRole)) return requested as UserRole;
  if (availableWorkspace(user, user.role)) return user.role;
  return user.roles?.find((r) => availableWorkspace(user, r)) ?? 'customer';
}
