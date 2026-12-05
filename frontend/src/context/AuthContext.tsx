import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  linkWithPopup,
  linkWithCredential,
  updateProfile,
  signOut,
  sendPasswordResetEmail,
  signInAnonymously,
} from 'firebase/auth';
import { doc, getDocFromServer, setDoc, updateDoc } from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import type { User, UserRole, CustomerMember } from '../types';
import { firebaseAuth, firebaseDb, isFirebaseConfigured } from '../lib/firebase';
import { authErrorMessage, canOpenWorkspace, loginWorkspace, profileToUser, restoreWorkspace, workspaceBranch } from '../lib/authProfile';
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
  updateMemberProfile: (data: { name: string; phone?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function readUser(identity: FirebaseUser): Promise<User> {
  if (!firebaseDb) throw new Error('Dịch vụ đăng nhập chưa được cấu hình.');
  const profile = await getDocFromServer(doc(firebaseDb, 'users', identity.uid));
  return profileToUser(identity, profile.exists() ? profile.data() : undefined);
}

async function getNativeGoogleCredential() {
  const result = await FirebaseAuthentication.signInWithGoogle();
  const idToken = result.credential?.idToken;
  const accessToken = result.credential?.accessToken;
  if (!idToken) {
    throw new Error('Không nhận được Google ID Token trên thiết bị. Hãy kiểm tra file google-services.json và mã SHA-1 trên Firebase Console.');
  }
  return GoogleAuthProvider.credential(idToken, accessToken);
}

function workspaceStorageKey(uid: string) {
  return `dineflow_workspace:${uid}`;
}

function syncCustomerToLocalCrm(customer: {
  id: string;
  name: string;
  email: string;
  phone?: string;
  authProvider: 'email' | 'google';
}) {
  try {
    const key = 'dineflow_crm_customers_v1';
    const raw = localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(list) ? list : [];
    const existingIdx = safeList.findIndex(
      (c: { id?: string; email?: string }) =>
        c.id === customer.id || (customer.email && c.email?.toLowerCase() === customer.email.toLowerCase()),
    );
    const digits = String(259300 + safeList.length * 137 + customer.id.charCodeAt(customer.id.length - 1)).slice(0, 6);
    if (existingIdx >= 0) {
      safeList[existingIdx] = {
        ...safeList[existingIdx],
        id: customer.id,
        name: customer.name,
        email: customer.email,
        authProvider: customer.authProvider,
      };
    } else {
      safeList.unshift({
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone || '',
        points: 0,
        tier: 'Bronze',
        favoriteItemIds: [],
        cardCode: `DINE-${digits}`,
        status: 'active',
        baseSpend: 0,
        authProvider: customer.authProvider,
        source: 'firebase',
        createdAt: Date.now(),
      });
    }
    localStorage.setItem(key, JSON.stringify(safeList));
  } catch {
    // ignore storage errors
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentRole, setCurrentRole] = useState<UserRole>('customer');
  const [activeBranchId, updateBranchId] = useState(() => localStorage.getItem('dineflow_active_branch') || 'b-q1');
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [authError, setAuthError] = useState('');
  const [isLoginPage, setIsLoginPage] = useState(
    () => window.location.pathname === '/login' || sessionStorage.getItem('dineflow_guest') !== 'true',
  );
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
      const version = ++generation.current;
      setLoading(true);
      setCurrentUser(null);
      setCurrentRole('customer');
      try {
        if (identity) {
          const user = await readUser(identity);
          if (!alive || version !== generation.current) return;
          setCurrentUser(user);
          const workspace = restoreWorkspace(user, sessionStorage.getItem(workspaceStorageKey(user.id)));
          setCurrentRole(workspace);
          updateBranchId(previous => workspaceBranch(user, workspace, previous));
          setIsLoginPage(window.location.pathname === '/login');
          setAuthError('');
        } else {
          const params = new URLSearchParams(window.location.search);
          const hasQrParam = Boolean(params.get('table'));
          const isGuestSession = sessionStorage.getItem('dineflow_guest') === 'true';
          if (hasQrParam) {
            sessionStorage.setItem('dineflow_guest', 'true');
          }
          if (firebaseAuth && (hasQrParam || isGuestSession)) {
            // Tự động đăng nhập ẩn danh để khách quét QR có thể đồng bộ đơn hàng & trạng thái bàn lên Firestore
            signInAnonymously(firebaseAuth).catch(err =>
              console.warn('[AuthContext] Anonymous sign-in failed (hãy kiểm tra Anonymous Auth trên Firebase Console):', err),
            );
          }
          setIsLoginPage(window.location.pathname === '/login' || (!hasQrParam && !isGuestSession));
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
    if (!firebaseAuth) throw new Error('Dịch vụ đăng nhập chưa được thiết lập.');
    signingIn.current = true;
    generation.current++;
    setAuthError('');
    setCurrentUser(null);
    setCurrentRole('customer');
    try {
      const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      if (role === 'customer' && firebaseDb) {
        const profileRef = doc(firebaseDb, 'users', credential.user.uid);
        const existingSnap = await getDocFromServer(profileRef).catch(() => null);
        if (existingSnap && !existingSnap.exists()) {
          const fallbackName = (credential.user.displayName || credential.user.email?.split('@')[0] || 'Thành viên')
            .trim()
            .slice(0, 80);
          const safeName = fallbackName.length >= 2 ? fallbackName : 'Thành viên';
          const cleanEmail = (credential.user.email || email).trim().toLowerCase();
          await setDoc(profileRef, {
            name: safeName,
            email: cleanEmail,
            role: 'customer',
            status: 'active',
            authProvider: 'email',
            points: 0,
            tier: 'Bronze',
            createdAt: Date.now(),
          }).catch(() => undefined);
          syncCustomerToLocalCrm({
            id: credential.user.uid,
            name: safeName,
            email: cleanEmail,
            authProvider: 'email',
          });
        }
      }
      const user = await readUser(credential.user);
      const workspace = loginWorkspace(user, role);
      if (!workspace) {
        throw new Error('Tài khoản không thuộc vai trò đã chọn. Hãy chọn đúng vai trò hoặc liên hệ quản trị viên.');
      }
      setCurrentUser(user);
      setCurrentRole(workspace);
      updateBranchId(previous => workspaceBranch(user, workspace, previous));
      sessionStorage.setItem(workspaceStorageKey(user.id), workspace);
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
      const cleanEmail = email.trim().toLowerCase();
      await setDoc(doc(firebaseDb, 'users', credential.user.uid), {
        name: cleanName,
        email: cleanEmail,
        role: 'customer',
        status: 'active',
        authProvider: 'email',
        points: 0,
        tier: 'Bronze',
        createdAt: Date.now(),
      });
      syncCustomerToLocalCrm({
        id: credential.user.uid,
        name: cleanName,
        email: cleanEmail,
        authProvider: 'email',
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
      const credential = Capacitor.isNativePlatform()
        ? await signInWithCredential(firebaseAuth, await getNativeGoogleCredential())
        : await signInWithPopup(firebaseAuth, new GoogleAuthProvider());
      googleSignedIn = true;
      const identity = credential.user;
      const profileRef = doc(firebaseDb, 'users', identity.uid);
      const snapshot = await getDocFromServer(profileRef);

      if (!snapshot.exists()) {
        // Tài khoản Google chưa được quản trị viên gán quyền.
        if (role !== 'customer') {
          throw new Error('Tài khoản Google này chưa có quyền nhân viên. Hãy đăng nhập bằng tài khoản đã được cấp và liên kết Google trước.');
        }
        const safeName = (identity.displayName || identity.email?.split('@')[0] || 'Thành viên')
          .trim().slice(0, 80);
        const name = safeName.length >= 2 ? safeName : 'Thành viên';
        const googleEmail = (identity.email || '').trim().toLowerCase();
        await setDoc(profileRef, {
          name,
          email: googleEmail,
          role: 'customer',
          status: 'active',
          authProvider: 'google',
          points: 0,
          tier: 'Bronze',
          createdAt: Date.now(),
        });
        syncCustomerToLocalCrm({
          id: identity.uid,
          name,
          email: googleEmail,
          authProvider: 'google',
        });
      }

      const user = await readUser(identity);
      const workspace = loginWorkspace(user, role);
      if (!workspace) {
        throw new Error('Tài khoản Google không có quyền vào vai trò đã chọn. Hãy chọn đúng vai trò hoặc liên hệ Admin.');
      }

      setCurrentUser(user);
      setCurrentRole(workspace);
      updateBranchId(previous => workspaceBranch(user, workspace, previous));
      sessionStorage.setItem(workspaceStorageKey(user.id), workspace);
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
      const msg = (error as { message?: string })?.message ?? '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        /cancel/i.test(msg)
      ) {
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
      const linked = Capacitor.isNativePlatform()
        ? await linkWithCredential(identity, await getNativeGoogleCredential())
        : await linkWithPopup(identity, new GoogleAuthProvider());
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
      if (Capacitor.isNativePlatform()) {
        await FirebaseAuthentication.signOut().catch(() => undefined);
      }
      if (firebaseAuth) await signOut(firebaseAuth);
      if (currentUser) sessionStorage.removeItem(workspaceStorageKey(currentUser.id));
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
    if (canOpenWorkspace(currentUser, role)) {
      setCurrentRole(role);
      updateBranchId(workspaceBranch(currentUser, role, activeBranchId));
      if (currentUser) sessionStorage.setItem(workspaceStorageKey(currentUser.id), role);
      navigate(false);
    } else if (!currentUser) {
      setLoginAudience('restaurant');
      navigate(true);
    }
  };

  const setActiveBranchId = (id: string) => {
    if (currentRole !== 'customer' && currentRole !== 'admin' && currentUser?.branchId !== id) return;
    updateBranchId(id);
    localStorage.setItem('dineflow_active_branch', id);
  };

  const enterGuest = () => {
    sessionStorage.setItem('dineflow_guest', 'true');
    setCurrentRole('customer');
    // Đăng nhập ẩn danh Firebase nếu chưa có phiên để thỏa mãn Firestore Security Rules (request.auth != null)
    if (firebaseAuth && !firebaseAuth.currentUser) {
      signInAnonymously(firebaseAuth).catch(() => undefined);
    }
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

  const updateMemberProfile = async (data: { name: string; phone?: string }) => {
    if (!firebaseAuth?.currentUser || !firebaseDb || !currentUser) {
      throw new Error('Vui lòng đăng nhập tài khoản thành viên để cập nhật thông tin.');
    }
    if (firebaseAuth.currentUser.isAnonymous) {
      throw new Error('Tài khoản khách vãng lai không thể cập nhật hồ sơ. Vui lòng đăng ký hoặc đăng nhập Thành viên.');
    }
    const cleanName = data.name.trim().slice(0, 80);
    if (cleanName.length < 2) {
      throw new Error('Họ và tên phải có ít nhất 2 ký tự.');
    }
    const cleanPhone = (data.phone ?? '').trim().slice(0, 30);
    if (cleanPhone && !/^[0-9+\-\s().]{7,20}$/.test(cleanPhone)) {
      throw new Error('Số điện thoại không hợp lệ (chỉ gồm 7–20 chữ số).');
    }

    const identity = firebaseAuth.currentUser;
    const profileRef = doc(firebaseDb, 'users', identity.uid);

    await updateProfile(identity, { displayName: cleanName }).catch(() => undefined);

    try {
      const existingSnap = await getDocFromServer(profileRef).catch(() => null);
      if (existingSnap && existingSnap.exists()) {
        await updateDoc(profileRef, {
          name: cleanName,
          phone: cleanPhone,
          updatedAt: Date.now(),
        });
      } else {
        const provider: 'email' | 'google' = identity.providerData.some(p => p.providerId === 'google.com')
          ? 'google'
          : 'email';
        await setDoc(profileRef, {
          name: cleanName,
          email: (identity.email || currentUser.email || '').trim().toLowerCase(),
          phone: cleanPhone,
          role: 'customer',
          status: 'active',
          authProvider: provider,
          points: 0,
          tier: 'Bronze',
          createdAt: Date.now(),
        });
      }
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'permission-denied') {
        throw new Error('Không thể lưu lên hệ thống. Hãy kiểm tra Firestore Rules mới nhất đã được Publish.');
      }
      throw new Error(authErrorMessage(error));
    }

    setCurrentUser(prev => (prev ? { ...prev, name: cleanName, phone: cleanPhone } : prev));
    const provider: 'email' | 'google' = identity.providerData.some(p => p.providerId === 'google.com')
      ? 'google'
      : 'email';
    syncCustomerToLocalCrm({
      id: identity.uid,
      name: cleanName,
      email: (identity.email || currentUser.email || '').trim().toLowerCase(),
      phone: cleanPhone,
      authProvider: provider,
    });
  };

  const isAnonymousGuest = Boolean(firebaseAuth?.currentUser?.isAnonymous);
  const currentMember: CustomerMember | null =
    currentUser && !isAnonymousGuest && currentRole === 'customer' && loginWorkspace(currentUser, 'customer') ? {
    id: currentUser.id,
    name: currentUser.name,
    email: currentUser.email,
    phone: currentUser.phone,
    points: 0,
    tier: 'Bronze',
    favoriteItemIds: [],
  } : null;

  return (
    <AuthContext.Provider value={{
      currentUser, currentRole, activeBranchId, currentMember,
      loading, authError, isLoginPage, loginAudience,
      login, registerCustomer, loginWithGoogle, linkGoogleAccount, logout, switchRole, setActiveBranchId,
      memberLogout: logout, enterGuest, openLogin, resetPassword, updateMemberProfile,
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
