import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChefHat, Eye, EyeOff, Heart, LayoutGrid, LoaderCircle, LockKeyhole, Mail, ShieldCheck, Sparkles, Store, Utensils, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isFirebaseConfigured } from '../../lib/firebase';
import type { LoginRole } from '../../lib/authProfile';
import './TrangDangNhap.css';

const copyrightYear = new Date().getFullYear();

const restaurantRoles = [
  { role: 'staff' as const, label: 'Phục vụ', description: 'Chăm sóc từng bàn ăn', icon: LayoutGrid },
  { role: 'kitchen' as const, label: 'Bếp', description: 'Gửi trọn vị ngon', icon: ChefHat },
  { role: 'admin' as const, label: 'Admin', description: 'Điều hành nhà hàng', icon: ShieldCheck },
];

export function TrangDangNhap() {
  const { login, enterGuest, resetPassword, loginAudience, authError, currentUser, switchRole } = useAuth();
  const [audience, setAudience] = useState(loginAudience);
  const [role, setRole] = useState<LoginRole | null>(null);
  const [memberForm, setMemberForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const showForm = audience === 'restaurant' ? role !== null : memberForm;
  const selectedRole = audience === 'customer' ? 'customer' : role;
  const selectedLabel = audience === 'customer' ? 'thành viên' : restaurantRoles.find(item => item.role === role)?.label;

  const selectAudience = (next: typeof audience) => {
    setAudience(next); setRole(null); setMemberForm(false); setError(''); setNotice(''); setPassword('');
  };
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedRole || busy) return;
    setError(''); setNotice(''); setBusy(true);
    try { await login(email, password, selectedRole); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể đăng nhập. Vui lòng thử lại.'); }
    finally { setBusy(false); }
  };
  const handleResetPassword = async () => {
    setError(''); setNotice('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Vui lòng nhập email hợp lệ trước khi yêu cầu đặt lại mật khẩu.'); return;
    }
    setBusy(true);
    try { await resetPassword(email); setNotice('Nếu email có tài khoản, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu. Hãy kiểm tra cả thư rác.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể gửi email.'); }
    finally { setBusy(false); }
  };

  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="DineFlow — Kết nối từng trải nghiệm">
        <a className="auth-brand" href="/login" aria-label="DineFlow — Trang đăng nhập">
          <span className="auth-brand-icon"><Utensils size={23} /></span>
          <span>Dine<span className="auth-brand-accent">Flow</span><small>E-MENU & NHÀ HÀNG</small></span>
        </a>
        <div className="auth-story-content">
          <span className="auth-eyebrow"><span /> MỖI BỮA ĂN, MỘT KẾT NỐI</span>
          <h1>Trọn vị ngon.<br /><em>Mượt từng trải nghiệm.</em></h1>
          <p>Từ lựa chọn món yêu thích đến căn bếp rộn ràng.<br className="auth-desktop-break" /> DineFlow kết nối mọi khoảnh khắc tại nhà hàng.</p>
          <div className="auth-illustration" aria-hidden="true">
            <div className="auth-orbit auth-orbit-one" /><div className="auth-orbit auth-orbit-two" />
            <div className="auth-plate"><div className="auth-plate-inner"><Utensils size={54} strokeWidth={1.3} /><span>made with love</span><Heart size={14} fill="currentColor" /></div></div>
            <div className="auth-ticket"><span className="auth-ticket-icon"><ChefHat size={22} /></span><div><strong>Bàn 08 · Đơn mới</strong><small>Sẵn sàng cho một bữa ngon</small></div><span className="auth-ticket-dot" /></div>
            <div className="auth-mini-note"><span><Check size={15} /></span> Chạm nhẹ, gọi món ngay</div>
            <Sparkles className="auth-sparkle" size={28} />
          </div>
          <div className="auth-story-tags"><span><Utensils size={14} /> Gọi món dễ dàng</span><span><ChefHat size={14} /> Phối hợp nhịp nhàng</span></div>
        </div>
        <p className="auth-story-footer">Đặt trải nghiệm của bạn vào trung tâm.</p>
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
              <button className="auth-primary" onClick={enterGuest}>Khám phá thực đơn <ArrowRight size={18} /></button>
              <div className="auth-member-invite"><span><Heart size={17} /> Bạn là thành viên DineFlow?</span><button onClick={() => { setMemberForm(true); setError(''); }}>Đăng nhập thành viên <ArrowRight size={15} /></button><small>Gắn kết với những bữa ăn bạn yêu thích.</small></div>
            </div>
          )}

          {audience === 'restaurant' && (
            <div className="auth-role-section">
              <div className="auth-section-label">Chọn vị trí làm việc của bạn</div>
              <div className="auth-roles" role="group" aria-label="Vai trò bên quán">
                {restaurantRoles.map(({ role: value, label, description, icon: Icon }) => (
                  <button key={value} type="button" disabled={busy} aria-pressed={role === value} className={role === value ? 'selected' : ''} onClick={() => { setRole(value); setError(''); setNotice(''); setPassword(''); }}>
                    <span className="auth-role-icon"><Icon size={23} /></span><strong>{label}</strong><small>{description}</small>{role === value && <Check className="auth-role-check" size={13} />}
                  </button>
                ))}
              </div>
              {!role && <p className="auth-role-hint"><LockKeyhole size={15} /> Chọn vai trò để đăng nhập vào không gian làm việc.</p>}
            </div>
          )}

          {showForm && (
            <form className="auth-form" onSubmit={handleSubmit} aria-label={`Đăng nhập ${selectedLabel}`}>
              {audience === 'customer' && <button type="button" className="auth-back" disabled={busy} onClick={() => { setMemberForm(false); setError(''); setNotice(''); setPassword(''); }}><ArrowLeft size={15} /> Quay lại</button>}
              <h3>Đăng nhập {selectedLabel}</h3>
              <p>Dùng email và mật khẩu được cấp cho tài khoản của bạn.</p>
              <label htmlFor="login-email">Địa chỉ email</label>
              <div className="auth-input"><Mail size={18} /><input id="login-email" name="email" type="email" autoComplete="username" placeholder="ban@example.com" required value={email} disabled={busy} onChange={e => setEmail(e.target.value)} /></div>
              <label htmlFor="login-password">Mật khẩu</label>
              <div className="auth-input"><LockKeyhole size={18} /><input id="login-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Nhập mật khẩu của bạn" required value={password} disabled={busy} onChange={e => setPassword(e.target.value)} /><button type="button" aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
              <div className="auth-form-help"><span><ShieldCheck size={13} /> Bảo vệ tài khoản của bạn</span><button type="button" disabled={busy || !isFirebaseConfigured} onClick={handleResetPassword}>Quên mật khẩu?</button></div>
              {(error || authError) && <p className="auth-error" role="alert">{error || authError}</p>}
              {notice && <p className="auth-notice" role="status">{notice}</p>}
              {!isFirebaseConfigured && <p className="auth-notice" role="status">Đăng nhập đang được chuẩn bị. Bạn có thể tiếp tục xem thực đơn ở mục Khách hàng.</p>}
              <button type="submit" className="auth-primary" disabled={busy || !isFirebaseConfigured}>{busy ? <><LoaderCircle className="auth-spinner" size={18} /> Đang xử lý…</> : <>Đăng nhập {selectedLabel} <ArrowRight size={18} /></>}</button>
            </form>
          )}
          {!showForm && authError && <p className="auth-error" role="alert">{authError}</p>}
          {currentUser && <button className="auth-return" onClick={() => switchRole(currentUser.role)}>Quay lại tài khoản {currentUser.name} <ArrowRight size={15} /></button>}
          <div className="auth-assistance">Cần hỗ trợ? <span>Liên hệ nhân viên hoặc quản trị viên nhà hàng.</span></div>
        </div>
        <footer className="auth-footer"><span>© {copyrightYear} DineFlow</span><span>Được tạo nên cho những bữa ăn ngon <Heart size={12} /></span></footer>
      </section>
    </main>
  );
}
