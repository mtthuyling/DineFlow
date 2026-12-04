import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { X, Award, Gift, LogOut, User, Pencil, CheckCircle2, AlertCircle, Save } from 'lucide-react';

interface HoiVienModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HoiVienModal: React.FC<HoiVienModalProps> = ({ isOpen, onClose }) => {
  const { currentMember, openLogin, memberLogout, updateMemberProfile } = useAuth();
  const { vouchers } = useRestaurant();

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');

  useEffect(() => {
    if (isOpen && currentMember) {
      setEditName(currentMember.name || '');
      setEditPhone(currentMember.phone || '');
      setSaveError('');
      setSaveSuccess('');
      setIsEditing(false);
    }
  }, [isOpen, currentMember]);

  if (!isOpen) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    setSaveSuccess('');
    setSaving(true);
    try {
      await updateMemberProfile({ name: editName, phone: editPhone });
      setSaveSuccess('Đã cập nhật thông tin tài khoản thành viên thành công!');
      setIsEditing(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Không thể cập nhật thông tin.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '480px',
          width: 'calc(100vw - 24px)',
          maxHeight: '90dvh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div className="modal-header" style={{ flexShrink: 0 }}>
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

        <div className="modal-body" style={{ padding: '20px', overflowY: 'auto', flex: 1, minHeight: 0 }}>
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
                    <p style={{ fontSize: '0.8rem', opacity: 0.9, margin: '2px 0' }}>
                      SĐT: {currentMember.phone || 'Chưa cập nhật'}
                    </p>
                    {currentMember.email && (
                      <p style={{ fontSize: '0.76rem', opacity: 0.85, margin: 0 }}>
                        Email: {currentMember.email}
                      </p>
                    )}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.75rem', opacity: 0.85 }}>ĐIỂM TÍCH LŨY</div>
                    <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#FCF9EA' }}>
                      {currentMember.points} <span style={{ fontSize: '0.85rem' }}>điểm</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Thông báo & Form cập nhật thông tin tài khoản thành viên */}
              {saveSuccess && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    background: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    color: '#15803d',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    marginBottom: '14px',
                  }}
                >
                  <CheckCircle2 size={15} />
                  <span>{saveSuccess}</span>
                </div>
              )}

              {isEditing ? (
                <form
                  onSubmit={handleSaveProfile}
                  style={{
                    padding: '14px',
                    borderRadius: '14px',
                    background: '#FCF9EA',
                    border: '1px solid #e7c8a4',
                    marginBottom: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#533416' }}>
                    Cập nhật thông tin tài khoản
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '4px', color: '#533416' }}>
                      Họ và tên *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      placeholder="Nhập họ và tên của bạn"
                      className="form-input"
                      style={{ fontSize: '0.85rem', padding: '8px 11px', background: '#ffffff' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '4px', color: '#533416' }}>
                      Số điện thoại
                    </label>
                    <input
                      type="tel"
                      maxLength={30}
                      value={editPhone}
                      onChange={e => setEditPhone(e.target.value)}
                      placeholder="Ví dụ: 0901234567"
                      className="form-input"
                      style={{ fontSize: '0.85rem', padding: '8px 11px', background: '#ffffff' }}
                    />
                  </div>

                  {currentMember.email && (
                    <div>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '4px', color: '#7b5b3c' }}>
                        Email đăng nhập (không thể thay đổi)
                      </label>
                      <input
                        type="email"
                        value={currentMember.email}
                        disabled
                        className="form-input"
                        style={{ fontSize: '0.83rem', padding: '8px 11px', background: '#f3efe6', color: '#7b5b3c' }}
                      />
                    </div>
                  )}

                  {saveError && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#dc2626', fontSize: '0.79rem', fontWeight: 600 }}>
                      <AlertCircle size={14} />
                      <span>{saveError}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '4px' }}>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setIsEditing(false);
                        setEditName(currentMember.name || '');
                        setEditPhone(currentMember.phone || '');
                        setSaveError('');
                      }}
                      className="btn btn-secondary btn-sm"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="btn btn-primary btn-sm"
                    >
                      <Save size={14} />
                      <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditName(currentMember.name || '');
                    setEditPhone(currentMember.phone || '');
                    setSaveError('');
                    setSaveSuccess('');
                    setIsEditing(true);
                  }}
                  className="btn btn-secondary btn-sm w-full"
                  style={{
                    marginBottom: '18px',
                    borderColor: '#e7c8a4',
                    background: '#FCF9EA',
                    color: '#533416',
                    fontWeight: 700,
                  }}
                >
                  <Pencil size={14} color="var(--primary)" />
                  <span>Cập nhật thông tin tài khoản</span>
                </button>
              )}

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
