import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  linkWithPopup,
  updateProfile,
  signOut,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, getDocFromServer, setDoc } from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import type { User, UserRole, CustomerMember } from '../types';
import { firebaseAuth, firebaseDb, isFirebaseConfigured } from '../lib/firebase';
import { authErrorMessage, canOpenWorkspace, matchesLoginRole, profileToUser, workspaceBranch } from '../lib/authProfile';
import type { LoginRole } from '../lib/authProfile';
import { initialUsers, initialCustomers, DEMO_DEFAULT_PASSWORD } from '../data/duLieuKhoiTao';

function getStoredStaffAccounts(): User[] {
  try {
    const raw = localStorage.getItem('df_staff_list');
    if (!raw) return initialUsers;
    const parsed = JSON.parse(raw) as User[];
    // Gộp cả tài khoản mẫu mới nếu localStorage cũ chưa có
    const existingEmails = new Set(parsed.map(u => u.email.toLowerCase()));
    const merged = [...parsed, ...initialUsers.filter(u => !existingEmails.has(u.email.toLowerCase()))];
    return merged;
  } catch {
    return initialUsers;
  }
}

interface AuthContextType {
  currentUser: User | null;
  currentRole: UserRole;
  activeBranchId: string;
  currentMember: CustomerMember | null;
  demoAccounts: User[];
  demoMembers: CustomerMember[];
  loading: boolean;
  authError: string;
  isLoginPage: boolean;
  loginAudience: 'customer' | 'restaurant';
  login: (email: string, password: string, role: LoginRole) => Promise<void>;
  loginDemoUser: (userIdOrEmail: string) => void;
  loginDemoMember: (memberIdOrEmail: string) => void;
  registerCustomer: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: (role: LoginRole) => Promise<void>;
  linkGoogleAccount: () => Promise<void>;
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
  try {
    const profile = await getDocFromServer(doc(firebaseDb, 'users', identity.uid));
    if (profile.exists()) {
      return profileToUser(identity, profile.data());
    }
  } catch {
    // Nếu Firestore chưa bật hoặc Rules chặn đọc, fallback xuống kiểm tra email nhân sự hoặc hồ sơ khách hàng
  }
  const email = (identity.email || '').trim().toLowerCase();
  if (email) {
    const matchedStaff = getStoredStaffAccounts().find(u => u.email.toLowerCase() === email && u.status === 'active');
    if (matchedStaff) {
      return {
        ...matchedStaff,
        id: identity.uid,
        name: identity.displayName || matchedStaff.name,
      };
    }
  }
  return profileToUser(identity, undefined);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const saved = sessionStorage.getItem('dineflow_demo_user');
      return saved ? (JSON.parse(saved) as User) : null;
    } catch {
      return null;
    }
  });
  const [demoMemberProfile, setDemoMemberProfile] = useState<CustomerMember | null>(() => {
    try {
      const saved = sessionStorage.getItem('dineflow_demo_member');
      return saved ? (JSON.parse(saved) as CustomerMember) : null;
    } catch {
      return null;
    }
  });
  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    try {
      const saved = sessionStorage.getItem('dineflow_demo_user');
      if (saved) {
        const u = JSON.parse(saved) as User;
        return u.role;
      }
    } catch {
      // ignore
    }
    return 'customer';
  });
  const [activeBranchId, updateBranchId] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const qrBranch = params.get('branch');
    if (qrBranch && qrBranch.trim()) {
      localStorage.setItem('dineflow_active_branch', qrBranch.trim());
      return qrBranch.trim();
    }
    return localStorage.getItem('dineflow_active_branch') || 'b-q1';
  });
  const [loading, setLoading] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('table')) return false;
    return isFirebaseConfigured && !sessionStorage.getItem('dineflow_demo_user');
  });
  const [authError, setAuthError] = useState('');
  const [isLoginPage, setIsLoginPage] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('table')) {
      sessionStorage.setItem('dineflow_guest', 'true');
      return false;
    }
    return (
      window.location.pathname === '/login' ||
      (sessionStorage.getItem('dineflow_guest') !== 'true' && !sessionStorage.getItem('dineflow_demo_user'))
    );
  });
  const [loginAudience, setLoginAudience] = useState<'customer' | 'restaurant'>('customer');
  const signingIn = useRef(false);
  const generation = useRef(0);

  const navigate = (loginPage: boolean) => {
    const path = `${loginPage ? '/login' : '/'}${window.location.search}`;
    if (window.location.pathname !== (loginPage ? '/login' : '/')) {
      window.history.pushState(null, '', path);
    }
    setIsLoginPage(loginPage);
  };

  useEffect(() => {
    if (!loading && isLoginPage && window.location.pathname !== '/login') {
      window.history.replaceState(null, '', `/login${window.location.search}`);
    }
  }, [isLoginPage, loading]);

  useEffect(() => {
    const onPopState = () => setIsLoginPage(window.location.pathname === '/login');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    // Tuyệt đối không khôi phục quyền từ dữ liệu demo cũ.
    for (const key of ['dineflow_current_user', 'dineflow_current_role', 'dineflow_current_member']) {
      localStorage.removeItem(key);
    }
    if (!firebaseAuth) return;

    let alive = true;
    const unsubscribe = onAuthStateChanged(firebaseAuth, async identity => {
      if (signingIn.current) return;
      // Nếu đang dùng tài khoản giả lập (demo), giữ nguyên phiên giả lập khi chưa có Firebase user
      if (!identity && sessionStorage.getItem('dineflow_demo_user')) {
        setLoading(false);
        return;
      }
      const version = ++generation.current;
      setLoading(true);
      setCurrentUser(null);
      setCurrentRole('customer');
      try {
        if (identity) {
          sessionStorage.removeItem('dineflow_demo_user');
          sessionStorage.removeItem('dineflow_demo_member');
          setDemoMemberProfile(null);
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

  const loginDemoUser = (userIdOrEmail: string) => {
    const staffAccounts = getStoredStaffAccounts();
    const target = staffAccounts.find(
      u => u.id === userIdOrEmail || u.email.toLowerCase() === userIdOrEmail.trim().toLowerCase(),
    );
    if (!target) {
      setAuthError('Không tìm thấy tài khoản giả lập này.');
      return;
    }
    if (target.status === 'locked') {
      setAuthError(`Tài khoản "${target.name}" hiện đang bị khóa trong mục Quản lý nhân sự.`);
      return;
    }
    sessionStorage.setItem('dineflow_demo_user', JSON.stringify(target));
    sessionStorage.removeItem('dineflow_demo_member');
    sessionStorage.removeItem('dineflow_guest');
    setDemoMemberProfile(null);
    setCurrentUser(target);
    setCurrentRole(target.role);
    if (target.branchId) {
      updateBranchId(target.branchId);
      localStorage.setItem('dineflow_active_branch', target.branchId);
    }
    setAuthError('');
    navigate(false);
  };

  const loginDemoMember = (memberIdOrEmail: string) => {
    const member = initialCustomers.find(
      c => c.id === memberIdOrEmail || c.email.toLowerCase() === memberIdOrEmail.trim().toLowerCase(),
    );
    if (!member) {
      setAuthError('Không tìm thấy hồ sơ hội viên giả lập.');
      return;
    }
    const asUser: User = {
      id: member.id,
      name: member.name,
      email: member.email,
      phone: member.phone,
      role: 'customer',
      status: 'active',
    };
    sessionStorage.setItem('dineflow_demo_user', JSON.stringify(asUser));
    sessionStorage.setItem('dineflow_demo_member', JSON.stringify(member));
    sessionStorage.removeItem('dineflow_guest');
    setDemoMemberProfile(member);
    setCurrentUser(asUser);
    setCurrentRole('customer');
    setAuthError('');
    navigate(false);
  };

  const login = async (email: string, password: string, role: LoginRole) => {
    const cleanEmail = email.trim().toLowerCase();
    const staffAccounts = getStoredStaffAccounts();
    const matchedDemoStaff = staffAccounts.find(u => u.email.toLowerCase() === cleanEmail);
    const matchedDemoMember = initialCustomers.find(c => c.email.toLowerCase() === cleanEmail);

    // Ưu tiên đăng nhập Firebase Auth thật trước để có phiên `request.auth` ghi được vào Cloud Firestore
    if (firebaseAuth) {
      signingIn.current = true;
      generation.current++;
      setAuthError('');
      setCurrentUser(null);
      setCurrentRole('customer');
      try {
        const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
        const user = await readUser(credential.user);
        if (!matchesLoginRole(user.role, role)) {
          throw new Error('Tài khoản không thuộc vai trò đã chọn. Hãy chọn đúng vai trò hoặc liên hệ quản trị viên.');
        }
        sessionStorage.removeItem('dineflow_demo_user');
        sessionStorage.removeItem('dineflow_demo_member');
        setCurrentUser(user);
        setCurrentRole(user.role);
        if (user.branchId) updateBranchId(user.branchId);
        sessionStorage.removeItem('dineflow_guest');
        navigate(false);
        return;
      } catch (error) {
        await signOut(firebaseAuth).catch(() => undefined);
        // Nếu tài khoản chưa tạo trên Firebase Auth nhưng khớp tài khoản demo cục bộ thì fallback sang demo
        if (matchedDemoStaff && (password === DEMO_DEFAULT_PASSWORD || password === 'dineflow123')) {
          if (matchedDemoStaff.status === 'locked') {
            throw new Error(`Tài khoản "${matchedDemoStaff.name}" đã bị khóa quyền truy cập.`);
          }
          if (!matchesLoginRole(matchedDemoStaff.role, role)) {
            throw new Error('Tài khoản không thuộc vai trò đã chọn. Hãy chọn đúng vai trò hoặc liên hệ quản trị viên.');
          }
          loginDemoUser(matchedDemoStaff.id);
          return;
        }
        if (matchedDemoMember && role === 'customer' && (password === DEMO_DEFAULT_PASSWORD || password === 'dineflow123')) {
          loginDemoMember(matchedDemoMember.id);
          return;
        }
        throw new Error(authErrorMessage(error));
      } finally {
        signingIn.current = false;
        setLoading(false);
      }
    }

    // Fallback khi chưa cấu hình Firebase
    if (matchedDemoStaff && (password === DEMO_DEFAULT_PASSWORD || password === 'dineflow123')) {
      if (matchedDemoStaff.status === 'locked') {
        throw new Error(`Tài khoản "${matchedDemoStaff.name}" đã bị khóa quyền truy cập.`);
      }
      if (!matchesLoginRole(matchedDemoStaff.role, role)) {
        throw new Error('Tài khoản không thuộc vai trò đã chọn. Hãy chọn đúng vai trò hoặc liên hệ quản trị viên.');
      }
      loginDemoUser(matchedDemoStaff.id);
      return;
    }

    if (matchedDemoMember && role === 'customer' && (password === DEMO_DEFAULT_PASSWORD || password === 'dineflow123')) {
      loginDemoMember(matchedDemoMember.id);
      return;
    }

    throw new Error('Dịch vụ đăng nhập Firebase chưa được thiết lập.');
  };

  // Tự đăng ký chỉ dành cho khách hàng/thành viên.
  const registerCustomer = async (name: string, email: string, password: string) => {
    if (!firebaseAuth || !firebaseDb) throw new Error('Firebase chưa được cấu hình.');
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      throw new Error('Họ tên phải dài từ 2 đến 80 ký tự.');
    }
    if (password.length < 8) throw new Error('Mật khẩu cần tối thiểu 8 ký tự.');

    signingIn.current = true;
    generation.current++;
    setAuthError('');
    setCurrentUser(null);
    setCurrentRole('customer');
    try {
      // Firebase tự đăng nhập ngay sau khi tạo tài khoản.
      const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
      // Lưu tên trong Authentication để có tên dự phòng nếu hồ sơ chưa đọc được.
      await updateProfile(credential.user, { displayName: cleanName }).catch(() => undefined);
      // Security Rules chỉ cho UID này tạo đúng hồ sơ customer/active.
      await setDoc(doc(firebaseDb, 'users', credential.user.uid), {
        name: cleanName,
        role: 'customer',
        status: 'active',
      });
      const user = await readUser(credential.user);
      setCurrentUser(user);
      setCurrentRole('customer');
      sessionStorage.removeItem('dineflow_guest');
      navigate(false);
    } catch (error) {
      await signOut(firebaseAuth).catch(() => undefined);
      const code = (error as { code?: string })?.code;
      if (code === 'auth/email-already-in-use') {
        throw new Error('Email đã được đăng ký. Hãy chọn Đăng nhập thành viên.');
      }
      if (code === 'auth/weak-password') {
        throw new Error('Mật khẩu quá yếu. Hãy chọn mật khẩu mạnh hơn.');
      }
      if (code === 'permission-denied') {
        throw new Error('Không thể lưu hồ sơ thành viên. Hãy kiểm tra Firestore Rules đã Publish.');
      }
      throw new Error(authErrorMessage(error));
    } finally {
      signingIn.current = false;
      setLoading(false);
    }
  };

  // Google sử dụng cùng hệ thống phân quyền như đăng nhập mật khẩu.
  // Tài khoản Google mới chỉ được tự tạo hồ sơ CUSTOMER.
  const loginWithGoogle = async (role: LoginRole): Promise<void> => {
    if (!firebaseAuth || !firebaseDb) throw new Error('Firebase chưa được cấu hình.');
    signingIn.current = true;
    generation.current++;
    setAuthError('');

    const previousUser = firebaseAuth.currentUser;
    let googleSignedIn = false;
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const credential = await signInWithPopup(firebaseAuth, provider);
      googleSignedIn = true;
      const identity = credential.user;
      const profileRef = doc(firebaseDb, 'users', identity.uid);

      try {
        const snapshot = await getDocFromServer(profileRef);
        if (!snapshot.exists() && role === 'customer') {
          const safeName = (identity.displayName || identity.email?.split('@')[0] || 'Thành viên')
            .trim().slice(0, 80);
          const name = safeName.length >= 2 ? safeName : 'Thành viên';
          await setDoc(profileRef, { name, role: 'customer', status: 'active' });
        }
      } catch {
        // Bỏ qua lỗi đọc/ghi Firestore nếu Firestore Rules chưa publish để đăng nhập Google cho khách hàng vẫn hoạt động mượt
      }

      const user = await readUser(identity);
      if (!matchesLoginRole(user.role, role)) {
        throw new Error('Tài khoản Google không có quyền vào vai trò đã chọn. Hãy chọn đúng vai trò hoặc liên hệ Admin.');
      }

      sessionStorage.removeItem('dineflow_demo_user');
      sessionStorage.removeItem('dineflow_demo_member');
      setDemoMemberProfile(null);
      setCurrentUser(user);
      setCurrentRole(user.role);
      if (user.branchId) updateBranchId(user.branchId);
      sessionStorage.removeItem('dineflow_guest');
      navigate(false);
    } catch (error) {
      // Không đăng xuất tài khoản cũ nếu người dùng chỉ đóng popup Google.
      if (googleSignedIn) {
        await signOut(firebaseAuth).catch(() => undefined);
        setCurrentUser(null);
        setCurrentRole('customer');
      } else if (firebaseAuth.currentUser?.uid !== previousUser?.uid) {
        await signOut(firebaseAuth).catch(() => undefined);
      }
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error('Bạn đã đóng cửa sổ đăng nhập Google.');
      }
      if (code === 'auth/popup-blocked') {
        throw new Error('Trình duyệt đang chặn popup. Hãy cho phép popup rồi thử lại.');
      }
      if (code === 'auth/account-exists-with-different-credential') {
        throw new Error('Email này đã có tài khoản bằng phương thức khác. Hãy đăng nhập bằng mật khẩu, sau đó chọn Liên kết Google để giữ nguyên quyền.');
      }
      if (code === 'permission-denied') {
        throw new Error('Không thể tạo hồ sơ khách hàng. Hãy kiểm tra Firestore Rules đã được Publish.');
      }
      throw new Error(authErrorMessage(error));
    } finally {
      signingIn.current = false;
      setLoading(false);
    }
  };

  // Nhân viên/Admin đăng nhập bằng mật khẩu trước, rồi liên kết Google với
  // đúng Firebase UID hiện tại. Nhờ vậy không mất quyền trong users/{uid}.
  const linkGoogleAccount = async (): Promise<void> => {
    if (!firebaseAuth?.currentUser || !currentUser) {
      throw new Error('Hãy đăng nhập tài khoản hiện tại bằng email/mật khẩu trước.');
    }
    const identity = firebaseAuth.currentUser;
    if (identity.providerData.some(provider => provider.providerId === 'google.com')) {
      throw new Error('Tài khoản này đã được liên kết Google.');
    }
    try {
      const linked = await linkWithPopup(identity, new GoogleAuthProvider());
      if (linked.user.uid !== currentUser.id) {
        throw new Error('Liên kết không hợp lệ: UID đã thay đổi.');
      }
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/credential-already-in-use') {
        throw new Error('Google này đã được liên kết với một tài khoản Firebase khác.');
      }
      if (code === 'auth/provider-already-linked') {
        throw new Error('Tài khoản này đã được liên kết Google.');
      }
      if (code === 'auth/popup-closed-by-user') {
        throw new Error('Bạn đã đóng cửa sổ liên kết Google.');
      }
      if (code === 'auth/popup-blocked') {
        throw new Error('Hãy cho phép popup để liên kết tài khoản Google.');
      }
      throw new Error(authErrorMessage(error));
    }
  };

  const logout = async () => {
    try {
      sessionStorage.removeItem('dineflow_demo_user');
      sessionStorage.removeItem('dineflow_demo_member');
      setDemoMemberProfile(null);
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
    if (canOpenWorkspace(currentUser?.role, role)) {
      setCurrentRole(role);
      updateBranchId(workspaceBranch(currentUser, role, activeBranchId));
      navigate(false);
    } else if (!currentUser) {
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

  const currentMember: CustomerMember | null = demoMemberProfile || (currentUser?.role === 'customer' ? {
    id: currentUser.id,
    name: currentUser.name,
    email: currentUser.email,
    phone: currentUser.phone,
    points: 150,
    tier: 'Silver',
    favoriteItemIds: [],
  } : null);

  const demoAccounts = getStoredStaffAccounts();

  return (
    <AuthContext.Provider value={{
      currentUser, currentRole, activeBranchId, currentMember,
      demoAccounts, demoMembers: initialCustomers,
      loading, authError, isLoginPage, loginAudience,
      login, loginDemoUser, loginDemoMember, registerCustomer, loginWithGoogle, linkGoogleAccount, logout, switchRole, setActiveBranchId,
      memberLogout: logout, enterGuest, openLogin, resetPassword,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
