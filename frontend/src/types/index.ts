export type UserRole = 'admin' | 'manager' | 'staff' | 'kitchen' | 'customer';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  branchId?: string;
  status: 'active' | 'locked';
  avatar?: string;
  roles?: UserRole[];
  accountId?: number;
  roleBranchIds?: Partial<Record<UserRole, string[]>>;
  assignedRoles?: UserRole[];
  assignments?: {
    role: UserRole;
    branch_ids: string[];
    starts_at: string | null;
    expires_at: string | null;
  }[];
  workspacePermissions?: Partial<Record<UserRole, string[]>>;
}
