import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import type { User, UserRole, CustomerMember } from '../types';
import { firebaseAuth, firebaseDb, isFirebaseConfigured } from '../lib/firebase';
import { authErrorMessage, matchesLoginRole, profileToUser } from '../lib/authProfile';
import type { LoginRole } from '../lib/authProfile';

interface AuthContextType {
  currentUser: User | null;
  currentRole: UserRole;
  activeBranchId: string;
  currentMember: CustomerMember | null;
  loading: boolean;
  authError: string;
  isLoginPage: boolean;
  loginAudience: 'customer' | 'restaurant';
  login: (email: string, password: string, role: LoginRole) => Promise<void>;
  logout: () => Promise<void>;
  switchRole: (role: UserRole) => void;
  setActiveBranchId: (branchId: string) => void;
  memberLogout: () => Promise<void>;
  enterGuest: () => void;
  openLogin: (audience?: 'customer' | 'restaurant') => void;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function readUser(identity: FirebaseUser): Promise<User> {
  if (!firebaseDb) throw new Error('Dịch vụ đăng nhập chưa được cấu hình.');
  const profile = await getDocFromServer(doc(firebaseDb, 'users', identity.uid));
  return profileToUser(identity, profile.exists() ? profile.data() : undefined);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Never restore authorization from the old demo's localStorage data.
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentRole, setCurrentRole] = useState<UserRole>('customer');
  const [activeBranchId, updateBranchId] = useState(() => localStorage.getItem('dineflow_active_branch') || 'b-q1');
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [authError, setAuthError] = useState('');
  const [isLoginPage, setIsLoginPage] = useState(() => window.location.pathname === '/login' || sessionStorage.getItem('dineflow_guest') !== 'true');
  const [loginAudience, setLoginAudience] = useState<'customer' | 'restaurant'>('customer');
  const signingIn = useRef(false);
  const generation = useRef(0);

  const navigate = (loginPage: boolean) => {
    const path = `${loginPage ? '/login' : '/'}${window.location.search}`;
    if (window.location.pathname !== (loginPage ? '/login' : '/')) window.history.pushState(null, '', path);
    setIsLoginPage(loginPage);
  };

  useEffect(() => {
    if (!loading && isLoginPage && window.location.pathname !== '/login') window.history.replaceState(null, '', `/login${window.location.search}`);
  }, [isLoginPage, loading]);

  useEffect(() => {
    const onPopState = () => setIsLoginPage(window.location.pathname === '/login');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    for (const key of ['dineflow_current_user', 'dineflow_current_role', 'dineflow_current_member']) localStorage.removeItem(key);
    if (!firebaseAuth) {
      return;
    }
    let alive = true;
    const unsubscribe = onAuthStateChanged(firebaseAuth, async identity => {
      if (signingIn.current) return;
      const version = ++generation.current;
      setLoading(true);
      setCurrentUser(null);
      setCurrentRole('customer');
      try {
        if (identity) {
          const user = await readUser(identity);
          if (!alive || version !== generation.current) return;
          setCurrentUser(user);
          setCurrentRole(user.role);
          if (user.branchId) updateBranchId(user.branchId);
          setIsLoginPage(window.location.pathname === '/login');
          setAuthError('');
        } else {
          setIsLoginPage(window.location.pathname === '/login' || sessionStorage.getItem('dineflow_guest') !== 'true');
        }
      } catch (error) {
        if (!alive || version !== generation.current) return;
        setAuthError(authErrorMessage(error));
        setIsLoginPage(true);
      } finally {
        if (alive && version === generation.current) setLoading(false);
      }
    });
    return () => { alive = false; unsubscribe(); };
  }, []);

  const login = async (email: string, password: string, role: LoginRole) => {
    if (!firebaseAuth) throw new Error('Dịch vụ đăng nhập chưa được thiết lập. Bạn vẫn có thể xem thực đơn với tư cách khách.');
    signingIn.current = true;
    generation.current++;
    setAuthError('');
    setCurrentUser(null);
    setCurrentRole('customer');
    try {
      const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      const user = await readUser(credential.user);
      if (!matchesLoginRole(user.role, role)) throw new Error('Tài khoản không thuộc vai trò đã chọn. Vui lòng chọn đúng vai trò hoặc liên hệ quản trị viên.');
      setCurrentUser(user);
      setCurrentRole(user.role);
      if (user.branchId) updateBranchId(user.branchId);
      sessionStorage.removeItem('dineflow_guest');
      navigate(false);
    } catch (error) {
      await signOut(firebaseAuth).catch(() => undefined);
      throw new Error(authErrorMessage(error));
    } finally {
      signingIn.current = false;
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      if (firebaseAuth) await signOut(firebaseAuth);
      generation.current++;
      setCurrentUser(null);
      setCurrentRole('customer');
      sessionStorage.removeItem('dineflow_guest');
      setAuthError('');
      navigate(true);
    } catch (error) {
      setAuthError(authErrorMessage(error));
      navigate(true);
    }
  };

  const switchRole = (role: UserRole) => {
    if (role === 'customer' || (currentUser && role === currentUser.role)) {
      setCurrentRole(role);
      if (role !== 'customer' && currentUser?.branchId) updateBranchId(currentUser.branchId);
      navigate(false);
    } else {
      setLoginAudience('restaurant');
      navigate(true);
    }
  };
  const setActiveBranchId = (id: string) => {
    if (currentRole !== 'customer' && currentUser?.role !== 'admin' && currentUser?.branchId !== id) return;
    updateBranchId(id);
    localStorage.setItem('dineflow_active_branch', id);
  };
  const enterGuest = () => {
    sessionStorage.setItem('dineflow_guest', 'true');
    setCurrentRole('customer');
    navigate(false);
  };
  const openLogin = (audience: 'customer' | 'restaurant' = 'customer') => {
    setLoginAudience(audience);
    setAuthError('');
    navigate(true);
  };
  const resetPassword = async (email: string) => {
    if (!firebaseAuth) throw new Error('Dịch vụ đăng nhập chưa được thiết lập.');
    try { await sendPasswordResetEmail(firebaseAuth, email.trim()); }
    catch (error) { throw new Error(authErrorMessage(error)); }
  };
  const currentMember: CustomerMember | null = currentUser?.role === 'customer' ? {
    id: currentUser.id, name: currentUser.name, email: currentUser.email, phone: currentUser.phone,
    points: 0, tier: 'Bronze', favoriteItemIds: [],
  } : null;

  return <AuthContext.Provider value={{ currentUser, currentRole, activeBranchId, currentMember,
    loading, authError, isLoginPage, loginAudience, login, logout, switchRole, setActiveBranchId,
    memberLogout: logout, enterGuest, openLogin, resetPassword }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
