import type { User, UserRole } from '../types';

export type LoginRole = 'customer' | 'staff' | 'kitchen' | 'admin';

function canUseGrantedWorkspace(user: User, workspace: UserRole) {
  const granted = user.role === workspace || user.roles?.includes(workspace);
  return Boolean(granted && (workspace === 'customer' || workspace === 'admin' || user.branchId?.trim()));
}

export function canOpenWorkspace(user: User | null, workspace: UserRole) {
  return workspace === 'customer' || (user !== null && canUseGrantedWorkspace(user, workspace));
}

export function workspaceBranch(user: User | null, workspace: UserRole, currentBranch: string) {
  return workspace === 'customer' || workspace === 'admin' ? currentBranch : user?.branchId ?? currentBranch;
}

export function loginWorkspace(user: User, selected: LoginRole): UserRole | undefined {
  if (canUseGrantedWorkspace(user, selected)) return selected;
  if (selected === 'admin' && canUseGrantedWorkspace(user, 'manager')) return 'manager';
  return undefined;
}

export function restoreWorkspace(user: User, saved: string | null): UserRole {
  const role = [user.role, ...(user.roles ?? [])].find(candidate => candidate === saved);
  return role && canUseGrantedWorkspace(user, role) ? role : user.role;
}

export function canUpdateOrderItemStatus(role: UserRole | undefined, itemStatus: string) {
  if (role === 'admin' || role === 'manager') return true;
  if (role === 'kitchen') return ['pending', 'preparing', 'ready'].includes(itemStatus);
  return role === 'staff' && ['preparing', 'ready', 'served'].includes(itemStatus);
}

export function canUpdateOrderStatus(role: UserRole | undefined, status: string) {
  if (role === 'admin') return true;
  if (role === 'customer') return status === 'pending_payment';
  if (role === 'kitchen') return ['preparing', 'item_completed'].includes(status);
  return (role === 'staff' || role === 'manager') &&
    ['received', 'preparing', 'item_completed', 'serving', 'served', 'pending_payment'].includes(status);
}

// Only a trusted Firestore document can assign restaurant access.
export function profileToUser(
  identity: { uid: string; email: string | null; displayName: string | null },
  profile: Record<string, unknown> | undefined,
): User {
  const role = profile?.role ?? 'customer';
  if (typeof role !== 'string' || !['customer', 'staff', 'kitchen', 'admin', 'manager'].includes(role)) {
    throw new Error('Hồ sơ tài khoản chưa được cấu hình đúng. Vui lòng liên hệ quản trị viên.');
  }
  if (profile?.status === 'locked' || (role !== 'customer' && profile?.status !== 'active')) {
    throw new Error('Tài khoản chưa được kích hoạt hoặc đã bị khóa. Vui lòng liên hệ quản trị viên.');
  }
  if (role !== 'customer' && role !== 'admin' && (typeof profile?.branchId !== 'string' || !profile.branchId.trim())) {
    throw new Error('Tài khoản chưa được gán chi nhánh. Vui lòng liên hệ quản trị viên.');
  }

  // Danh sách vai trò hợp lệ trong hệ thống
  const allowedRoles: UserRole[] = [
    'customer', 'staff', 'kitchen', 'admin', 'manager'
  ];

  // Lấy danh sách vai trò từ Firestore
  const firestoreRoles = profile?.roles;

  // Kiểm tra dữ liệu vai trò
  if (
    firestoreRoles !== undefined &&
    (!Array.isArray(firestoreRoles) ||
      !firestoreRoles.every(
        (item) => typeof item === 'string' &&
          allowedRoles.includes(item as UserRole)
      ))
  ) {
    throw new Error('Danh sách vai trò không hợp lệ.');
  }

  // Kết hợp vai trò chính và các vai trò bổ sung
  const roles: UserRole[] = [
    ...new Set([
      role as UserRole,
      ...((firestoreRoles as UserRole[] | undefined) ?? [])
    ])
  ];
  if (roles.some(grant => grant !== 'customer') && profile?.status !== 'active') {
    throw new Error('Tài khoản chưa được kích hoạt hoặc đã bị khóa. Vui lòng liên hệ quản trị viên.');
  }

  return {
    id: identity.uid,
    email: identity.email ?? '',
    name: typeof profile?.name === 'string' ? profile.name : identity.displayName || identity.email?.split('@')[0] || 'Thành viên',
    phone: typeof profile?.phone === 'string' ? profile.phone : '',
    role: role as UserRole,
    roles: roles,
    status: 'active',
    branchId: typeof profile?.branchId === 'string' ? profile.branchId : undefined,
  };
}


export function matchesLoginRole(
  actual: UserRole,
  selected: LoginRole,
  roles?: UserRole[]
) {
  // Nếu không có danh sách roles, dùng vai trò chính
  const allowedRoles = roles ?? [actual];

  // Kiểm tra vai trò người dùng muốn đăng nhập
  if (allowedRoles.includes(selected)) {
    return true;
  }

  // Giữ cách đăng nhập Admin của Manager như trước
  if (
    selected === 'admin' &&
    allowedRoles.includes('manager')
  ) {
    return true;
  }

  return false;
}

export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code;
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'Email hoặc mật khẩu không chính xác.';
    case 'auth/invalid-email': return 'Địa chỉ email không hợp lệ.';
    case 'auth/too-many-requests': return 'Bạn đã thử quá nhiều lần. Vui lòng đợi một lúc rồi thử lại.';
    case 'auth/network-request-failed': return 'Không thể kết nối. Vui lòng kiểm tra mạng và thử lại.';
    case 'auth/user-disabled': return 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.';
    case 'auth/operation-not-allowed': return 'Đăng nhập email chưa được bật. Vui lòng liên hệ quản trị viên.';
    case 'auth/invalid-api-key':
    case 'auth/configuration-not-found': return 'Dịch vụ đăng nhập chưa được cấu hình. Vui lòng liên hệ quản trị viên.';
    case 'permission-denied':
    case 'unavailable': return 'Không thể đọc quyền tài khoản. Vui lòng thử lại hoặc liên hệ quản trị viên.';
    default: return code ? 'Không thể đăng nhập lúc này. Vui lòng thử lại.' : error instanceof Error ? error.message : 'Đã xảy ra lỗi. Vui lòng thử lại.';
  }
}
