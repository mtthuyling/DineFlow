import { useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, ChefHat, Eye, EyeOff, Heart,
  LayoutGrid, LoaderCircle, LockKeyhole, Mail, QrCode, ShieldCheck,
  Store, Utensils, Users, UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isFirebaseConfigured } from '../../lib/firebase';
import type { LoginRole } from '../../lib/authProfile';
import { DineFlowLogo } from '../common/DineFlowLogo';
import { QuetMaQrModal } from './QuetMaQrModal';
import './TrangDangNhap.css';


const copyrightYear = new Date().getFullYear();

const restaurantRoles = [
  { role: 'staff' as const, label: 'Phục vụ', description: 'Chăm sóc từng bàn ăn', icon: LayoutGrid },
  { role: 'kitchen' as const, label: 'Bếp', description: 'Gửi trọn vị ngon', icon: ChefHat },
  { role: 'admin' as const, label: 'Admin', description: 'Điều hành nhà hàng', icon: ShieldCheck },
];

export function TrangDangNhap() {
  const {
    login, registerCustomer, loginWithGoogle, linkGoogleAccount, enterGuest, resetPassword,
    loginAudience, authError, currentUser, switchRole,
  } = useAuth();

  const [audience, setAudience] = useState(loginAudience);
  const [role, setRole] = useState<LoginRole | null>(null);
  const [memberForm, setMemberForm] = useState(false);
  const [registerForm, setRegisterForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  const showForm = audience === 'restaurant' ? role !== null : memberForm;
  const selectedRole = audience === 'customer' ? 'customer' : role;
  const selectedLabel = audience === 'customer'
    ? 'thành viên'
    : restaurantRoles.find(item => item.role === role)?.label;
  const isRegister = audience === 'customer' && registerForm;

  const clearMessages = () => {
    setError('');
    setNotice('');
  };

  const openMemberForm = (register: boolean) => {
    setAudience('customer');
    setMemberForm(true);
    setRegisterForm(register);
    setPassword('');
    setConfirmPassword('');
    clearMessages();
  };

  const selectAudience = (next: typeof audience) => {
    setAudience(next);
    setRole(null);
    setMemberForm(false);
    setRegisterForm(false);
    setPassword('');
    setConfirmPassword('');
    clearMessages();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    clearMessages();

    if (isRegister) {
      if (name.trim().length < 2 || name.trim().length > 80) {
        setError('Họ tên phải dài từ 2 đến 80 ký tự.');
        return;
      }
      if (password.length < 8) {
        setError('Mật khẩu cần tối thiểu 8 ký tự.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Mật khẩu xác nhận không khớp.');
        return;
      }
    } else if (!selectedRole) {
      return;
    }

    setBusy(true);
    try {
      if (isRegister) {
        // Tự tạo hồ sơ customer, không nhận role từ form.
        await registerCustomer(name, email, password);
      } else if (selectedRole) {
        await login(email, password, selectedRole);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xử lý yêu cầu. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!selectedRole || busy) return;
    clearMessages();
    setBusy(true);
    try {
      await loginWithGoogle(selectedRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng nhập Google.');
    } finally {
      setBusy(false);
    }
  };

  const handleLinkGoogle = async () => {
    if (busy) return;
    clearMessages();
    setBusy(true);
    try {
      await linkGoogleAccount();
      setNotice('Đã liên kết Google với tài khoản hiện tại. Từ lần sau, bạn có thể đăng nhập bằng Google và giữ nguyên vai trò.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể liên kết Google.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async () => {
    clearMessages();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Vui lòng nhập email hợp lệ trước khi yêu cầu đặt lại mật khẩu.');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email);
      setNotice('Nếu email có tài khoản, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu. Hãy kiểm tra cả thư rác.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="DineFlow — Kết nối từng trải nghiệm">
        <a className="auth-brand" href="/login" aria-label="DineFlow — Trang đăng nhập">
          <DineFlowLogo size={46} rounded="rounded" />
          <span>Dine<span className="auth-brand-accent">Flow</span><small>E-MENU & NHÀ HÀNG</small></span>
        </a>
        <div className="auth-story-content">
          <span className="auth-eyebrow"><span /> TINH HOA BẢN SẮC VIỆT</span>
          <h1>Hồn Việt trong từng món ngon.<br /><em>Đưa ẩm thực Việt vươn tầm.</em></h1>
          <p>Gìn giữ hương vị truyền thống, nâng niu trải nghiệm hiện đại.<br className="auth-desktop-break" /> DineFlow đồng hành đưa tinh hoa ẩm thực Việt tỏa sáng vươn xa.</p>
          <div className="auth-story-tags"><span><Utensils size={14} /> Hương vị chuẩn Việt</span><span><ChefHat size={14} /> Phục vụ tinh tế</span></div>
        </div>
        <p className="auth-story-footer">Tự hào bản sắc — Đưa ẩm thực Việt vươn tầm.</p>
      </section>

      <section className="auth-main" aria-label="Lựa chọn truy cập">
        <div className="auth-topline"><span>Chào mừng đến với DineFlow</span><span className="auth-online"><span /> Sẵn sàng phục vụ</span></div>
        <div className="auth-panel">
          <span className="auth-step">BẮT ĐẦU TRẢI NGHIỆM</span>
          <h2>Rất vui được đón bạn<span>!</span></h2>
          <p className="auth-subtitle">Bạn đến thưởng thức hay cùng chúng tôi phục vụ?</p>
          <div className="auth-audience" role="group" aria-label="Bạn là ai?">
            <button type="button" disabled={busy} aria-pressed={audience === 'customer'} className={audience === 'customer' ? 'selected' : ''} onClick={() => selectAudience('customer')}><Users size={20} /><span>Khách hàng</span></button>
            <button type="button" disabled={busy} aria-pressed={audience === 'restaurant'} className={audience === 'restaurant' ? 'selected' : ''} onClick={() => selectAudience('restaurant')}><Store size={20} /><span>Bên quán</span></button>
          </div>

          {audience === 'customer' && !memberForm && (
            <div className="auth-customer-intro">
              <div className="auth-welcome-icon"><Utensils size={30} /></div>
              <h3>Một bữa ngon đang chờ bạn</h3>
              <p>Khám phá thực đơn, chọn món yêu thích và tận hưởng.<br />Không cần tài khoản, cứ tự nhiên nhé!</p>
              <button
                type="button"
                className="auth-primary"
                onClick={() => {
                  try {
                    const params = new URLSearchParams(window.location.search);
                    if (!params.get('table')) {
                      sessionStorage.removeItem('df_qr_table_bound');
                      sessionStorage.setItem('df_show_qr_nudge', 'true');
                    }
                  } catch {
                    // ignore storage errors
                  }
                  window.dispatchEvent(new Event('df:qr-table-updated'));
                  enterGuest();
                }}
              >
                Khám phá thực đơn <ArrowRight size={18} />
              </button>
              <button
                type="button"
                className="auth-qr-button"
                onClick={() => setIsQrModalOpen(true)}
              >
                <QrCode size={18} /> Quét mã QR tại bàn
              </button>
              <div className="auth-member-invite">
                <span><Heart size={17} /> Bạn là thành viên DineFlow?</span>
                <button type="button" onClick={() => openMemberForm(false)}>Đăng nhập thành viên <ArrowRight size={15} /></button>
                <small>Chưa có tài khoản?</small>
                <button type="button" onClick={() => openMemberForm(true)}><UserPlus size={15} /> Đăng ký thành viên</button>
              </div>
            </div>
          )}

          {audience === 'restaurant' && (
            <div className="auth-role-section">
              <div className="auth-section-label">Chọn vị trí làm việc của bạn</div>
              <div className="auth-roles" role="group" aria-label="Vai trò bên quán">
                {restaurantRoles.map(({ role: value, label, description, icon: Icon }) => (
                  <button key={value} type="button" disabled={busy} aria-pressed={role === value} className={role === value ? 'selected' : ''} onClick={() => { setRole(value); clearMessages(); setPassword(''); }}>
                    <span className="auth-role-icon"><Icon size={23} /></span><strong>{label}</strong><small>{description}</small>{role === value && <Check className="auth-role-check" size={13} />}
                  </button>
                ))}
              </div>
              {!role && <p className="auth-role-hint"><LockKeyhole size={15} /> Chọn vai trò để mở phần đăng nhập.</p>}
            </div>
          )}

          {showForm && (
            <form className="auth-form" onSubmit={handleSubmit} aria-label={isRegister ? 'Đăng ký thành viên' : `Đăng nhập ${selectedLabel}`}>
              {audience === 'customer' && (
                <button type="button" className="auth-back" disabled={busy} onClick={() => { setMemberForm(false); setRegisterForm(false); clearMessages(); setPassword(''); setConfirmPassword(''); }}><ArrowLeft size={15} /> Quay lại</button>
              )}
              <h3>{isRegister ? 'Tạo tài khoản thành viên' : `Đăng nhập ${selectedLabel}`}</h3>
              <p>{isRegister ? 'Đăng ký miễn phí để lưu hồ sơ thành viên DineFlow.' : 'Dùng email và mật khẩu của tài khoản của bạn.'}</p>

              {isRegister && (
                <>
                  <label htmlFor="register-name">Họ và tên</label>
                  <div className="auth-input"><Users size={18} /><input id="register-name" name="name" autoComplete="name" placeholder="Nhập họ và tên" minLength={2} maxLength={80} required value={name} disabled={busy} onChange={e => setName(e.target.value)} /></div>
                </>
              )}

              <label htmlFor="login-email">Địa chỉ email</label>
              <div className="auth-input"><Mail size={18} /><input id="login-email" name="email" type="email" autoComplete="email" placeholder="ban@example.com" required value={email} disabled={busy} onChange={e => setEmail(e.target.value)} /></div>
              <label htmlFor="login-password">Mật khẩu</label>
              <div className="auth-input">
                <LockKeyhole size={18} />
                <input id="login-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} placeholder={isRegister ? 'Tối thiểu 8 ký tự' : 'Nhập mật khẩu của bạn'} minLength={isRegister ? 8 : undefined} required value={password} disabled={busy} onChange={e => setPassword(e.target.value)} />
                <button type="button" aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>

              {isRegister && (
                <>
                  <label htmlFor="register-confirm">Xác nhận mật khẩu</label>
                  <div className="auth-input"><LockKeyhole size={18} /><input id="register-confirm" name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Nhập lại mật khẩu" required value={confirmPassword} disabled={busy} onChange={e => setConfirmPassword(e.target.value)} /></div>
                </>
              )}

              {!isRegister && (
                <div className="auth-form-help"><span><ShieldCheck size={13} /> Bảo vệ tài khoản của bạn</span><button type="button" disabled={busy || !isFirebaseConfigured} onClick={handleResetPassword}>Quên mật khẩu?</button></div>
              )}

              {(error || (!isRegister && authError)) && <p className="auth-error" role="alert">{error || authError}</p>}
              {notice && <p className="auth-notice" role="status">{notice}</p>}
              <button type="submit" className="auth-primary" disabled={busy || (isRegister && !isFirebaseConfigured)}>
                {busy ? <><LoaderCircle className="auth-spinner" size={18} /> Đang xử lý…</> : isRegister ? <><UserPlus size={18} /> Tạo tài khoản</> : <>Đăng nhập {selectedLabel} <ArrowRight size={18} /></>}
              </button>

              <div className="auth-google-divider"><span>hoặc</span></div>
              <button type="button" className="auth-google" disabled={busy || !isFirebaseConfigured} onClick={handleGoogleLogin}>
                <span className="auth-google-mark" aria-hidden="true">G</span>
                {busy ? 'Đang kết nối Google…' : isRegister ? 'Đăng ký nhanh bằng Google' : 'Đăng nhập bằng Google'}
              </button>
              {audience === 'restaurant' && (
                <p className="auth-google-hint">Tài khoản Phục vụ, Bếp và Admin phải được gán vai trò trong Firestore. Nếu trước đây đăng nhập bằng mật khẩu, hãy liên kết Google với tài khoản cũ trước.</p>
              )}

              {audience === 'customer' && (
                <div style={{ textAlign: 'center', marginTop: 18, fontSize: 13, color: '#7b5b3c' }}>
                  {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
                  <button type="button" disabled={busy} onClick={() => openMemberForm(!isRegister)} style={{ color: '#DB9558', fontWeight: 750, textDecoration: 'underline', textUnderlineOffset: 3 }}>
                    {isRegister ? 'Đăng nhập' : 'Đăng ký ngay'}
                  </button>
                </div>
              )}
            </form>
          )}

          {!showForm && authError && <p className="auth-error" role="alert">{authError}</p>}
          {currentUser && <button type="button" className="auth-return" onClick={() => switchRole(currentUser.role)}>Quay lại tài khoản {currentUser.name} <ArrowRight size={15} /></button>}
          {currentUser && (
            <button type="button" className="auth-link-google" disabled={busy || !isFirebaseConfigured} onClick={handleLinkGoogle}>
              Liên kết Google với tài khoản {currentUser.name}
            </button>
          )}
          {!showForm && error && <p className="auth-error" role="alert">{error}</p>}
          {!showForm && notice && <p className="auth-notice" role="status">{notice}</p>}
          <div className="auth-assistance">Cần hỗ trợ? <span>Liên hệ nhân viên hoặc quản trị viên nhà hàng.</span></div>
        </div>
        <footer className="auth-footer"><span>© {copyrightYear} DineFlow</span><span>Được tạo nên cho những bữa ăn ngon <Heart size={12} /></span></footer>
      </section>
      <QuetMaQrModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        onSuccess={() => {
          setIsQrModalOpen(false);
          enterGuest();
        }}
      />
    </main>
  );
}
