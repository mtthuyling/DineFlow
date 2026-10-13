import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { X, Lock, Mail, Eye, EyeOff } from 'lucide-react';

interface DangNhapModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DangNhapModal: React.FC<DangNhapModalProps> = ({ isOpen, onClose }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('admin@dineflow.vn');
  const [password, setPassword] = useState('123456');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');

  if (!isOpen) return null;

  const quickAccounts: { role: UserRole; label: string; email: string }[] = [
    { role: 'admin', label: '👑 Admin (Quản trị)', email: 'admin@dineflow.vn' },
    { role: 'manager', label: '🏢 Quản lý chi nhánh', email: 'manager@dineflow.vn' },
    { role: 'staff', label: '🛎️ Phục vụ bàn', email: 'waiter@dineflow.vn' },
    { role: 'kitchen', label: '🍳 Bếp trưởng (KDS)', email: 'chef@dineflow.vn' },
  ];

  const handleSelectRole = (acc: typeof quickAccounts[0]) => {
    setSelectedRole(acc.role);
    setEmail(acc.email);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login(email, selectedRole);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '780px',
          padding: 0,
          display: 'grid',
          gridTemplateColumns: '1fr 1.2fr',
          overflow: 'hidden',
          borderRadius: 'var(--radius-lg)',
        }}
      >
        {/* Cột trái: Ảnh nhà hàng và thông điệp thương hiệu */}
        <div
          style={{
            position: 'relative',
            background: 'linear-gradient(135deg, rgba(19, 62, 44, 0.9), rgba(15, 23, 42, 0.95)), url("https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80")',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            padding: '40px 30px',
            color: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 'var(--radius-full)', background: 'rgba(255, 255, 255, 0.2)', fontSize: '0.75rem', fontWeight: 800, marginBottom: '12px' }}>
              DINEFLOW F&B OS
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 900, color: '#ffffff', lineHeight: 1.3 }}>
              Hệ Thống E-Menu & Quản Lý Nhà Hàng Toàn Diện
            </h2>
            <p style={{ fontSize: '0.85rem', opacity: 0.85, marginTop: '10px', lineHeight: 1.5 }}>
              Tối ưu hóa quy trình khép kín: Khách quét QR gọi món → Bếp nhận vé nấu → Phục vụ bàn → Thanh toán & Báo cáo doanh thu.
            </p>
          </div>

          <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>
            Phiên bản DineFlow v2.6 Pro • Bản quyền 2026
          </div>
        </div>

        {/* Cột phải: Form đăng nhập */}
        <div style={{ padding: '36px 30px', background: '#ffffff', display: 'flex', flexDirection: 'column', justifyContent: 'center', position: 'relative' }}>
          <button
            onClick={onClose}
            style={{ position: 'absolute', top: '16px', right: '16px', padding: '6px', color: 'var(--text-muted)' }}
          >
            <X size={18} />
          </button>

          <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
            Đăng Nhập Hệ Thống
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '18px' }}>
            Chọn vai trò thử nghiệm nhanh hoặc nhập tài khoản của bạn:
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '20px' }}>
            {quickAccounts.map(acc => {
              const isSelected = selectedRole === acc.role;
              return (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => handleSelectRole(acc)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-md)',
                    border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                    background: isSelected ? '#fff7ed' : '#f8fafc',
                    color: isSelected ? 'var(--primary)' : 'var(--text-main)',
                    fontSize: '0.78rem',
                    fontWeight: isSelected ? 800 : 600,
                    textAlign: 'left',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {acc.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Email hoặc Số điện thoại:</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="form-input"
                  style={{ paddingLeft: '36px' }}
                  required
                />
              </div>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label className="form-label">Mật khẩu:</label>
                <a href="#forgot" style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>Quên mật khẩu?</a>
              </div>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="form-input"
                  style={{ paddingLeft: '36px', paddingRight: '36px' }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: '12px', top: '11px', color: 'var(--text-muted)' }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg w-full" style={{ marginTop: '6px' }}>
              Đăng Nhập Vào Hệ Thống
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
