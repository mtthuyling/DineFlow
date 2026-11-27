import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { X, Award, Gift, LogOut, User } from 'lucide-react';

interface HoiVienModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HoiVienModal: React.FC<HoiVienModalProps> = ({ isOpen, onClose }) => {
  const { currentMember, openLogin, memberLogout } = useAuth();
  const { vouchers } = useRestaurant();
  if (!isOpen) return null;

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
                background: '#FCF9EA',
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
                  background: 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)',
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
                        background: 'rgba(255, 246, 218, 0.25)',
                        padding: '3px 10px',
                        borderRadius: 'var(--radius-full)',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        letterSpacing: '0.05em',
                      }}
                    >
                      HẠNG {currentMember.tier.toUpperCase()}
                    </span>
                    <h4 style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: '8px', marginBottom: '2px', color: '#ffffff' }}>
                      {currentMember.name}
                    </h4>
                    <p style={{ fontSize: '0.8rem', opacity: 0.85 }}>SĐT: {currentMember.phone}</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.75rem', opacity: 0.85 }}>ĐIỂM TÍCH LŨY</div>
                    <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#FCF9EA' }}>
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
                        background: '#FCF9EA',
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
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              <User size={34} color="var(--primary)" style={{ marginBottom: '12px' }} />
              <h4>Đăng nhập thành viên</h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '12px 0 20px' }}>
                Đăng nhập bằng tài khoản thành viên của bạn. Bạn vẫn có thể gọi món mà không cần tài khoản.
              </p>
              <button className="btn btn-primary w-full" onClick={() => { onClose(); openLogin('customer'); }}>Đến trang đăng nhập</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
