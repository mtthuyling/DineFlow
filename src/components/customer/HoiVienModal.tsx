import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { X, Award, Gift, LogOut, User } from 'lucide-react';

interface HoiVienModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HoiVienModal: React.FC<HoiVienModalProps> = ({ isOpen, onClose }) => {
  const { currentMember, memberLogin, memberLogout } = useAuth();
  const { vouchers } = useRestaurant();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || phone.length < 9) {
      setError('Vui lòng nhập số điện thoại hợp lệ (từ 10 số)');
      return;
    }
    memberLogin(phone.trim());
    setError('');
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '480px' }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: '#fff7ed',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Award size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
                Thành Viên DineFlow Club
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                Tích điểm đổi quà & Lịch sử gọi món
              </p>
            </div>
          </div>
          <button onClick={onClose} style={{ padding: '6px' }}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ padding: '20px' }}>
          {currentMember ? (
            <div>
              {/* Thẻ thành viên VIP */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #1e293b, #0f172a)',
                  color: '#ffffff',
                  borderRadius: 'var(--radius-lg)',
                  padding: '20px',
                  marginBottom: '20px',
                  boxShadow: 'var(--shadow-md)',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span
                      style={{
                        background: 'rgba(255, 255, 255, 0.15)',
                        padding: '3px 10px',
                        borderRadius: 'var(--radius-full)',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        letterSpacing: '0.05em',
                      }}
                    >
                      HẠNG {currentMember.tier.toUpperCase()}
                    </span>
                    <h4 style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: '8px', marginBottom: '2px' }}>
                      {currentMember.name}
                    </h4>
                    <p style={{ fontSize: '0.8rem', opacity: 0.8 }}>SĐT: {currentMember.phone}</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>ĐIỂM TÍCH LŨY</div>
                    <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#f59e0b' }}>
                      {currentMember.points} <span style={{ fontSize: '0.85rem' }}>điểm</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Vouchers đang có */}
              <div style={{ marginBottom: '20px' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Gift size={16} color="var(--primary)" />
                  <span>ƯU ĐÃI DÀNH CHO BẠN</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {vouchers.filter(v => v.isActive).slice(0, 2).map(v => (
                    <div
                      key={v.id}
                      style={{
                        padding: '10px 14px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px dashed var(--primary)',
                        background: '#fffaf5',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--primary)' }}>
                          {v.code}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {v.description}
                        </div>
                      </div>
                      <span className="badge badge-tag-new">Khả dụng</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Đăng xuất tài khoản khách */}
              <button
                onClick={memberLogout}
                className="btn btn-secondary btn-sm w-full"
                style={{ color: '#ef4444' }}
              >
                <LogOut size={15} />
                <span>Thoát tài khoản thành viên</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleLogin}>
              <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                <div
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '50%',
                    background: 'var(--primary-light)',
                    color: 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 12px auto',
                  }}
                >
                  <User size={26} />
                </div>
                <h4 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '4px' }}>
                  Đăng Nhập Thành Viên
                </h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Không bắt buộc. Đăng nhập để tích điểm, lưu lịch sử gọi món và nhận voucher độc quyền.
                </p>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, display: 'block', marginBottom: '6px' }}>
                  Số điện thoại:
                </label>
                <input
                  type="tel"
                  placeholder="Ví dụ: 0988112233 hoặc số của bạn"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="form-input"
                  style={{ fontSize: '0.95rem' }}
                  required
                />
                {error && <p style={{ color: '#ef4444', fontSize: '0.78rem', marginTop: '4px' }}>{error}</p>}
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                  💡 Gợi ý số thử nghiệm: <code>0988112233</code> (Anh Minh - Gold) hoặc <code>0977445566</code> (Mai Lan - Silver)
                </p>
              </div>

              <button type="submit" className="btn btn-primary w-full btn-lg" style={{ borderRadius: 'var(--radius-md)' }}>
                Đăng nhập / Đăng ký nhanh
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
