import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRestaurant } from '../../context/RestaurantContext';
import {
  Utensils,
  Smartphone,
  LayoutGrid,
  ChefHat,
  BarChart3,
  Bell,
  MapPin,
  LogIn,
  LogOut,
  ChevronDown,
  CheckCircle,
} from 'lucide-react';
import { UserRole } from '../../types';

interface ThanhDieuHuongProps {
  onOpenCallInbox?: () => void;
}

export const ThanhDieuHuong: React.FC<ThanhDieuHuongProps> = ({ onOpenCallInbox }) => {
  const { currentRole, switchRole, activeBranchId, setActiveBranchId, currentUser, logout, openLogin } = useAuth();
  const { branches, staffCalls, tables, activeTableId, setActiveTableId } = useRestaurant();
  const [showBranchMenu, setShowBranchMenu] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);

  const pendingCalls = staffCalls.filter(c => c.status === 'pending');
  const activeBranch = branches.find(b => b.id === activeBranchId) || branches[0];
  const activeTable = tables.find(t => t.id === activeTableId) || tables[0];

  const roles: { role: UserRole; label: string; icon: React.ReactNode; desc: string }[] = [
    { role: 'customer', label: 'Khách hàng', icon: <Smartphone size={17} />, desc: 'Quét QR & Gọi món' },
    { role: 'staff', label: 'Phục vụ', icon: <LayoutGrid size={17} />, desc: 'Sơ đồ bàn & Order' },
    { role: 'kitchen', label: 'Bếp KDS', icon: <ChefHat size={17} />, desc: 'Chế biến món' },
    { role: 'admin', label: 'Quản trị', icon: <BarChart3 size={17} />, desc: 'Doanh thu & Hệ thống' },
  ];

  return (
    <header
      style={{
        height: 'var(--header-height)',
        background: '#ffffff',
        borderBottom: '1px solid var(--border-light)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
      }}
    >
      <div className="container" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* Logo & Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              cursor: 'pointer',
              userSelect: 'none',
            }}
            onClick={() => switchRole('customer')}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #f97316, #ea580c)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 3px 10px rgba(249, 115, 22, 0.35)',
              }}
            >
              <Utensils size={20} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#0f172a' }}>
                  Dine<span style={{ color: 'var(--primary)' }}>Flow</span>
                </span>
                <span
                  style={{
                    background: '#ffedd5',
                    color: '#c2410c',
                    fontSize: '0.68rem',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontWeight: 700,
                  }}
                >
                  F&B OS
                </span>
              </div>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1 }}>
                Hệ thống E-Menu & Nhà hàng
              </p>
            </div>
          </div>

          {/* Chi nhánh đang chọn */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setShowBranchMenu(!showBranchMenu)}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', padding: '6px 10px' }}
              title="Chọn chi nhánh hoạt động"
            >
              <MapPin size={14} color="var(--primary)" />
              <span style={{ fontWeight: 600, maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeBranch ? activeBranch.name.replace(' (Trụ sở)', '') : 'Chọn chi nhánh'}
              </span>
              <ChevronDown size={14} />
            </button>

            {showBranchMenu && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  marginTop: '6px',
                  background: '#ffffff',
                  border: '1px solid var(--border-light)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-lg)',
                  width: '260px',
                  zIndex: 60,
                  overflow: 'hidden',
                }}
              >
                <div style={{ padding: '8px 12px', background: '#f8fafc', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  DANH SÁCH CHI NHÁNH
                </div>
                {branches.filter(branch => currentRole === 'customer' || currentUser?.role === 'admin' || currentUser?.branchId === branch.id).map(branch => (
                  <div
                    key={branch.id}
                    onClick={() => {
                      setActiveBranchId(branch.id);
                      setShowBranchMenu(false);
                    }}
                    style={{
                      padding: '10px 12px',
                      cursor: 'pointer',
                      borderBottom: '1px solid #f1f5f9',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: branch.id === activeBranchId ? '#fff7ed' : '#ffffff',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', color: branch.id === activeBranchId ? 'var(--primary)' : '#0f172a' }}>
                        {branch.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{branch.openHours}</div>
                    </div>
                    {branch.id === activeBranchId && <CheckCircle size={16} color="var(--primary)" />}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Chọn bàn giả lập (khi ở chế độ khách) */}
          {currentRole === 'customer' && (
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setShowTableMenu(!showTableMenu)}
                className="btn btn-outline btn-sm"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', padding: '6px 10px' }}
                title="Đổi mã QR / bàn khách đang ngồi"
              >
                <span>Mã QR: <strong>{activeTable ? activeTable.name : 'Bàn 08'}</strong></span>
                <ChevronDown size={14} />
              </button>

              {showTableMenu && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    marginTop: '6px',
                    background: '#ffffff',
                    border: '1px solid var(--border-light)',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: 'var(--shadow-lg)',
                    width: '200px',
                    zIndex: 60,
                    maxHeight: '260px',
                    overflowY: 'auto',
                  }}
                >
                  <div style={{ padding: '8px 12px', background: '#f8fafc', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    CHỌN BÀN QUÉT QR
                  </div>
                  {tables
                    .filter(t => t.branchId === activeBranchId)
                    .map(t => (
                      <div
                        key={t.id}
                        onClick={() => {
                          setActiveTableId(t.id);
                          setShowTableMenu(false);
                        }}
                        style={{
                          padding: '8px 12px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          background: t.id === activeTableId ? '#fff7ed' : '#ffffff',
                          borderBottom: '1px solid #f8fafc',
                        }}
                      >
                        <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{t.name}</span>
                        {t.id === activeTableId && <CheckCircle size={15} color="var(--primary)" />}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Nút chuyển đổi vai trò (Role Switcher) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            background: 'var(--bg-surface)',
            padding: '4px',
            borderRadius: 'var(--radius-full)',
            gap: '2px',
          }}
        >
          {roles.filter(item => item.role === 'customer' || item.role === currentUser?.role || (item.role === 'admin' && currentUser?.role === 'manager')).map(item => {
            const isActive = currentRole === item.role || (item.role === 'admin' && currentRole === 'manager');
            return (
              <button
                key={item.role}
                onClick={() => switchRole(item.role === 'admin' && currentUser?.role === 'manager' ? 'manager' : item.role)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.83rem',
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? '#ffffff' : 'var(--text-muted)',
                  background: isActive ? 'linear-gradient(135deg, var(--primary), var(--primary-hover))' : 'transparent',
                  boxShadow: isActive ? '0 2px 8px var(--primary-glow)' : 'none',
                  transition: 'all 0.2s ease',
                }}
                title={item.desc}
              >
                {item.icon}
                <span className="hide-on-mobile">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Hành động bên phải & Tài khoản */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Chuông gọi phục vụ */}
          {currentRole !== 'customer' && (
            <button
              onClick={onOpenCallInbox}
              style={{
                position: 'relative',
                padding: '8px',
                borderRadius: 'var(--radius-full)',
                background: pendingCalls.length > 0 ? '#fef2f2' : 'var(--bg-surface)',
                color: pendingCalls.length > 0 ? '#ef4444' : 'var(--text-muted)',
              }}
              title="Yêu cầu gọi nhân viên từ các bàn"
            >
              <Bell size={19} className={pendingCalls.length > 0 ? 'pulse-animation' : ''} />
              {pendingCalls.length > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-3px',
                    right: '-3px',
                    background: '#ef4444',
                    color: '#ffffff',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {pendingCalls.length}
                </span>
              )}
            </button>
          )}

          {/* Hồ sơ nhân viên / Nút Đăng nhập */}
          {currentUser ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                <span style={{ fontSize: '0.83rem', fontWeight: 700, color: '#0f172a' }}>
                  {currentUser.name}
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--primary)', fontWeight: 600, textTransform: 'capitalize' }}>
                  {currentUser.role === 'customer' ? 'Thành viên' : currentUser.role === 'admin' ? 'Quản trị viên' : currentUser.role === 'manager' ? 'Quản lý' : currentUser.role === 'kitchen' ? 'Bếp KDS' : 'Phục vụ bàn'}
                </span>
              </div>
              <button
                onClick={logout}
                className="btn btn-secondary btn-sm"
                style={{ padding: '6px 8px' }}
                title="Đăng xuất"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => openLogin('restaurant')}
              className="btn btn-primary btn-sm"
              style={{ fontSize: '0.8rem' }}
            >
              <LogIn size={15} />
              <span>Bên quán</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
