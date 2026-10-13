import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole, CustomerMember } from '../types';
import { initialUsers, initialCustomers } from '../data/duLieuKhoiTao';

interface AuthContextType {
  currentUser: User | null;
  currentRole: UserRole;
  activeBranchId: string;
  currentMember: CustomerMember | null;
  login: (email: string, role?: UserRole) => boolean;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  setActiveBranchId: (branchId: string) => void;
  memberLogin: (phone: string) => boolean;
  memberLogout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('dineflow_current_user');
    return saved ? JSON.parse(saved) : initialUsers[0]; // Mặc định là Admin
  });

  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    return (localStorage.getItem('dineflow_current_role') as UserRole) || 'admin';
  });

  const [activeBranchId, setActiveBranchId] = useState<string>(() => {
    return localStorage.getItem('dineflow_active_branch') || 'b-q1';
  });

  const [currentMember, setCurrentMember] = useState<CustomerMember | null>(() => {
    const saved = localStorage.getItem('dineflow_current_member');
    return saved ? JSON.parse(saved) : null;
  });

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('dineflow_current_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('dineflow_current_user');
    }
    localStorage.setItem('dineflow_current_role', currentRole);
    localStorage.setItem('dineflow_active_branch', activeBranchId);
    if (currentMember) {
      localStorage.setItem('dineflow_current_member', JSON.stringify(currentMember));
    } else {
      localStorage.removeItem('dineflow_current_member');
    }
  }, [currentUser, currentRole, activeBranchId, currentMember]);

  const login = (email: string, forcedRole?: UserRole): boolean => {
    const found = initialUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (found) {
      setCurrentUser(found);
      setCurrentRole(forcedRole || found.role);
      if (found.branchId) {
        setActiveBranchId(found.branchId);
      }
      return true;
    }
    // Nếu nhập email khác hoặc forcedRole
    const fallbackUser: User = {
      id: `u-${Date.now()}`,
      name: email.split('@')[0],
      email,
      phone: '0900000000',
      role: forcedRole || 'staff',
      status: 'active',
      branchId: activeBranchId,
    };
    setCurrentUser(fallbackUser);
    setCurrentRole(fallbackUser.role);
    return true;
  };

  const logout = () => {
    setCurrentUser(null);
    setCurrentRole('customer');
  };

  const switchRole = (role: UserRole) => {
    setCurrentRole(role);
    if (role === 'customer') {
      // Chế độ khách hàng không bắt buộc đăng nhập nhân viên
      return;
    }
    // Tìm tài khoản phù hợp với vai trò
    const matchingUser = initialUsers.find(u => u.role === role);
    if (matchingUser) {
      setCurrentUser(matchingUser);
      if (matchingUser.branchId) {
        setActiveBranchId(matchingUser.branchId);
      }
    }
  };

  const memberLogin = (phone: string): boolean => {
    const member = initialCustomers.find(c => c.phone === phone);
    if (member) {
      setCurrentMember(member);
      return true;
    }
    // Tạo tài khoản thành viên mới nhanh
    const newMem: CustomerMember = {
      id: `c-${Date.now()}`,
      name: `Khách hàng ${phone.slice(-4)}`,
      phone,
      email: `${phone}@dineflow.vn`,
      points: 50,
      tier: 'Bronze',
      favoriteItemIds: [],
    };
    setCurrentMember(newMem);
    return true;
  };

  const memberLogout = () => {
    setCurrentMember(null);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentRole,
        activeBranchId,
        currentMember,
        login,
        logout,
        switchRole,
        setActiveBranchId,
        memberLogin,
        memberLogout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
