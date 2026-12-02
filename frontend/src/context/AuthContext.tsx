import React, {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  onIdTokenChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  type User as FirebaseUser,
} from 'firebase/auth';
import type { User, UserRole } from '../types';
import { firebaseAuth, isFirebaseConfigured } from '../lib/firebase';
import { ApiClient, ApiError, type ApiSession } from '../lib/apiClient';
import { apiProfile, availableWorkspace, resolveWorkspace } from '../lib/apiProfile';
import type { LoginRole } from '../lib/authProfile';
import { authErrorMessage } from '../lib/authProfile';
import { googleSignIn, googleLink } from '../lib/nativeAuth';
import { syncEmailVerification } from '../lib/emailVerification';

interface AuthContextType {
  currentUser: User | null;
  currentRole: UserRole;
  activeBranchId: string;

  loading: boolean;
  authError: string;
  isLoginPage: boolean;
  loginAudience: 'customer' | 'restaurant';
  api: ApiClient | null;
  verificationRequired: boolean;
  login: (email: string, password: string, role: LoginRole) => Promise<void>;
  registerCustomer: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: (role: LoginRole) => Promise<void>;
  linkGoogleAccount: () => Promise<void>;
  logout: () => Promise<void>;

  switchRole: (role: UserRole) => void;
  setActiveBranchId: (branch: string) => void;
  enterGuest: () => void;
  openLogin: (audience?: 'customer' | 'restaurant') => void;
  resetPassword: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  sendVerification: () => Promise<void>;
  checkVerification: () => Promise<void>;
}
const AuthContext = createContext<AuthContextType | undefined>(undefined);
class Authority {
  value: ApiSession | null = null;
  set(value: ApiSession | null) {
    this.value = value;
  }
  read() {
    return this.value && firebaseAuth?.currentUser?.uid === this.value.uid ? this.value : null;
  }
}
function errorText(error: unknown) {
  if (error instanceof ApiError)
    return (
      (
        {
          email_unverified: 'Hãy xác minh email Firebase trước khi tiếp tục.',
          account_locked: 'Tài khoản đã bị khóa.',
          profile_missing: 'Chưa có hồ sơ Laravel.',
          role_not_granted: 'Quyền làm việc đã bị thu hồi.',
        } as Record<string, string>
      )[error.code ?? ''] ?? error.message
    );
  return error instanceof Error && !('code' in error) ? error.message : authErrorMessage(error);
}
const storageKey = (uid: string) => `dineflow_workspace:${uid}`;
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setUser] = useState<User | null>(null);
  const [currentRole, setRole] = useState<UserRole>('customer');
  const [activeBranchId, setBranch] = useState('');
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [authError, setError] = useState('');
  const [verificationRequired, setVerification] = useState(false);
  const [isLoginPage, setLoginPage] = useState(
    () =>
      window.location.pathname === '/login' || sessionStorage.getItem('dineflow_guest') !== 'true',
  );
  const [loginAudience, setAudience] = useState<'customer' | 'restaurant'>('customer');
  const authority = useMemo(() => new Authority(), []);
  const version = useRef(0);
  const signingIn = useRef(false);
  const mounted = useRef(true);
  const pendingRole = useRef<UserRole | undefined>(undefined);
  const config = useMemo(() => {
    try {
      return {
        api: new ApiClient({
          base: import.meta.env.VITE_API_URL ?? '',
          production: import.meta.env.PROD && import.meta.env.MODE !== 'development',
          session: () => authority.read(),
          onSessionDenied: () =>
            window.dispatchEvent(new Event('dineflow:permissions-invalidated')),
        }),
        error: '',
      };
    } catch (error) {
      return { api: null, error: errorText(error) };
    }
  }, [authority]);
  const navigate = (login: boolean) => {
    setLoginPage(login);
    const path = login ? '/login' : '/';
    if (window.location.pathname !== path)
      window.history.pushState(null, '', path + window.location.search);
  };
  const apply = (user: User, desired: UserRole) => {
    const role = resolveWorkspace(user, desired);
    const identity = firebaseAuth?.currentUser;
    if (!identity || identity.uid !== user.id) return;
    authority.set({
      uid: identity.uid,
      workspace: role,
      token: (refresh) => identity.getIdToken(refresh),
    });
    setUser(user);
    setRole(role);
    setVerification(false);
    setError('');
    setBranch((previous) =>
      role === 'customer' || role === 'admin'
        ? previous
        : user.roleBranchIds?.[role]?.includes(previous)
          ? previous
          : (user.roleBranchIds?.[role]?.[0] ?? ''),
    );
    sessionStorage.setItem(storageKey(user.id), role);
  };
  const read = async (identity: FirebaseUser) => {
    if (!config.api) throw new Error(config.error);
    const client = new ApiClient({
      base: config.api.base,
      session: () =>
        firebaseAuth?.currentUser?.uid === identity.uid
          ? {
              uid: identity.uid,
              workspace: 'customer',
              token: (refresh) => identity.getIdToken(refresh),
            }
          : null,
    });
    const body = await client.request<{ data: Record<string, unknown> }>('auth/me', {
      identityOnly: true,
    });
    return apiProfile(identity, body.data);
  };
  const finish = async (identity: FirebaseUser, preference?: UserRole) => {
    const stamp = ++version.current;
    await syncEmailVerification(identity);
    if (!mounted.current || version.current !== stamp || firebaseAuth?.currentUser?.uid !== identity.uid) return;
    let user: User;
    try {
      // Laravel knows whether this UID already has an approved account.
      user = await read(identity);
    } catch (error) {
      if (stamp !== version.current || firebaseAuth?.currentUser?.uid !== identity.uid) return;
      if (error instanceof ApiError && error.code === 'email_unverified') {
        authority.set(null);
        setUser(null);
        setVerification(true);
        navigate(false);
        return false;
      }
      throw error;
    }
    if (
      !mounted.current ||
      version.current !== stamp ||
      firebaseAuth?.currentUser?.uid !== identity.uid
    )
      return;
    let desired =
      preference ?? resolveWorkspace(user, sessionStorage.getItem(storageKey(identity.uid)));
    if (preference && !availableWorkspace(user, preference)) {
      if (preference === 'admin' && availableWorkspace(user, 'manager')) desired = 'manager';
      else throw new Error('Tài khoản chưa được cấp vai trò đã chọn trong Laravel.');
    }
    apply(user, desired);
    pendingRole.current = undefined;
    if (preference !== undefined || window.location.pathname !== '/login') setLoginPage(false);
    return true;
  };
  const refreshProfile = async () => {
    const identity = firebaseAuth?.currentUser;
    if (!identity || signingIn.current) return;
    if (verificationRequired) {
      try { await checkVerification(); } catch { /* Keep verification screen until Firebase confirms. */ }
      return;
    }
    const stamp = ++version.current;
    try {
      const user = await read(identity);
      if (mounted.current && stamp === version.current)
        apply(user, resolveWorkspace(user, authority.read()?.workspace ?? null));
    } catch (error) {
      if (stamp !== version.current) return;
      if (error instanceof ApiError && [401, 403].includes(error.status)) {
        authority.set(null);
        setUser(null);
        setRole('customer');
        setError(errorText(error));
        navigate(true);
      }
    }
  };
  const identityChanged = useEffectEvent((identity: FirebaseUser | null) => {
    if (signingIn.current) return;
    setLoading(true);
    if (!identity) {
      version.current++;
      authority.set(null);
      setUser(null);
      setRole('customer');
      setVerification(false);
      setLoading(false);
      return;
    }
    const requestVersion = version.current + 1;
    finish(identity)
      .catch((e) => {
        if (mounted.current && version.current === requestVersion) {
          authority.set(null);
          setUser(null);
          setError(errorText(e));
          navigate(true);
        }
      })
      .finally(() => {
        if (mounted.current && version.current === requestVersion) setLoading(false);
      });
  });
  const refreshAuthority = useEffectEvent(() => {
    void refreshProfile();
  });
  useEffect(() => {
    mounted.current = true;
    for (const key of ['dineflow_current_user', 'dineflow_current_role', 'dineflow_current_member'])
      localStorage.removeItem(key);
    if (!firebaseAuth) {
      setLoading(false);
      return;
    }
    const unsubscribe = onIdTokenChanged(firebaseAuth, (identity) => identityChanged(identity));
    const timer = window.setInterval(() => {
      refreshAuthority();
    }, 15000);
    const resume = () => {
      if (document.visibilityState === 'visible') refreshAuthority();
    };
    const invalidated = () => {
      refreshAuthority();
    };
    const pop = () => setLoginPage(window.location.pathname === '/login');
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('focus', invalidated);
    window.addEventListener('dineflow:permissions-invalidated', invalidated);
    window.addEventListener('popstate', pop);
    return () => {
      mounted.current = false;
      version.current++;
      authority.set(null);
      unsubscribe();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('focus', invalidated);
      window.removeEventListener('dineflow:permissions-invalidated', invalidated);
      window.removeEventListener('popstate', pop);
    };
  }, [config.api, authority]);
  const authenticate = async (role: UserRole, action: () => Promise<FirebaseUser>) => {
    pendingRole.current = role;
    signingIn.current = true;
    version.current++;
    authority.set(null);
    setUser(null);
    setRole('customer');
    setError('');
    try {
      await finish(await action(), role);
      navigate(false);
      sessionStorage.removeItem('dineflow_guest');
    } catch (error) {
      setError(errorText(error));
      throw new Error(errorText(error));
    } finally {
      signingIn.current = false;
      setLoading(false);
    }
  };
  const requireAuth = () => {
    if (!firebaseAuth) throw new Error('Firebase chưa được cấu hình.');
    return firebaseAuth;
  };
  const login = (email: string, password: string, role: LoginRole) =>
    authenticate(
      role,
      async () => (await signInWithEmailAndPassword(requireAuth(), email.trim(), password)).user,
    );
  const registerCustomer = async (name: string, email: string, password: string) => {
    if (name.trim().length < 2 || password.length < 8)
      throw new Error('Họ tên cần ít nhất 2 ký tự, mật khẩu ít nhất 8 ký tự.');
    await authenticate('customer', async () => {
      const credential = await createUserWithEmailAndPassword(
        requireAuth(),
        email.trim(),
        password,
      );
      await updateProfile(credential.user, { displayName: name.trim().slice(0, 80) });
      try {
        await sendEmailVerification(credential.user);
      } catch {
        setError('Đã tạo tài khoản nhưng chưa gửi được email xác minh. Hãy gửi lại.');
      }
      return credential.user;
    });
  };
  const logout = async () => {
    try {
      await (await import('../lib/push')).disablePush(config.api);
    } catch {
      /* Logout must still clear identity if device unregister is offline. */
    }
    version.current++;
    authority.set(null);
    if (currentUser) sessionStorage.removeItem(storageKey(currentUser.id));
    await signOut(requireAuth());
    setUser(null);
    setRole('customer');
    setVerification(false);
    pendingRole.current = undefined;
    setError('');
    sessionStorage.removeItem('dineflow_guest');
    navigate(true);
  };
  const switchRole = (role: UserRole) => {
    if (currentUser && availableWorkspace(currentUser, role)) {
      apply(currentUser, role);
      navigate(false);
    }
  };
  const setActiveBranchId = (branch: string) => {
    if (
      currentRole === 'customer' ||
      currentRole === 'admin' ||
      currentUser?.roleBranchIds?.[currentRole]?.includes(branch)
    )
      setBranch(branch);
  };
  const enterGuest = () => {
    sessionStorage.setItem('dineflow_guest', 'true');
    if (currentUser) apply(currentUser, 'customer');
    else {
      authority.set(null);
      setRole('customer');
    }
    navigate(false);
  };
  const openLogin = (audience: 'customer' | 'restaurant' = 'customer') => {
    setAudience(audience);
    setError('');
    navigate(true);
  };
  const sendVerification = async () => {
    const identity = requireAuth().currentUser;
    if (!identity) throw new Error('Cần đăng nhập.');
    await sendEmailVerification(identity);
  };
  async function checkVerification() {
    const identity = requireAuth().currentUser;
    if (!identity || signingIn.current) return;
    const preference = pendingRole.current;
    signingIn.current = true;
    try {
      await identity.reload();
      await identity.getIdToken(true);
      const accepted = await finish(identity, preference);
      if (accepted === false) throw new Error('Email chưa được xác minh.');
    } finally {
      signingIn.current = false;
    }
  }
  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentRole,
        activeBranchId,

        loading,
        authError,
        isLoginPage,
        loginAudience,
        api: config.api,
        verificationRequired,
        login,
        registerCustomer,
        loginWithGoogle: (role) =>
          authenticate(role, async () => (await googleSignIn(requireAuth())).user),
        linkGoogleAccount: async () => {
          const user = requireAuth().currentUser;
          if (!user) throw new Error('Cần đăng nhập.');
          await googleLink(user);
        },
        logout,

        switchRole,
        setActiveBranchId,
        enterGuest,
        openLogin,
        resetPassword: (email) => sendPasswordResetEmail(requireAuth(), email.trim()),
        refreshProfile,
        sendVerification,
        checkVerification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within an AuthProvider');
  return value;
}
