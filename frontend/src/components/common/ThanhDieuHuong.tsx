import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRestaurant } from '../../context/RestaurantContext';
import {
  Utensils,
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
import { canOpenWorkspace } from '../../lib/authProfile';

interface ThanhDieuHuongProps {
  onOpenCallInbox?: () => void;
}

export const ThanhDieuHuong: React.FC<ThanhDieuHuongProps> = ({ onOpenCallInbox }) => {
  const {
    currentRole,
    switchRole,
    activeBranchId,
    setActiveBranchId,
    currentUser,
    logout,
    openLogin,
  } = useAuth();
  const { branches, staffCalls, tables, activeTableId, setActiveTableId, lastSyncedAt, syncIntervalSeconds, syncNow } = useRestaurant();
  const [showBranchMenu, setShowBranchMenu] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY <= 40) {
        setIsHeaderHidden(false);
      } else if (currentY > lastScrollYRef.current + 6 && currentY > 64) {
        setIsHeaderHidden(true);
        setShowBranchMenu(false);
        setShowTableMenu(false);
      } else if (currentY < lastScrollYRef.current - 6) {
        setIsHeaderHidden(false);
      }
      lastScrollYRef.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--header-offset',
      isHeaderHidden ? '0px' : 'var(--header-height)',
    );
    return () => {
      document.documentElement.style.removeProperty('--header-offset');
    };
  }, [isHeaderHidden]);

  const pendingCalls = staffCalls.filter(c => c.branchId === activeBranchId && c.status === 'pending');
  const activeBranch = branches.find(b => b.id === activeBranchId) || branches[0];
  const activeTable = tables.find(t => t.id === activeTableId) || tables[0];

  const roles: { role: UserRole; label: string; icon: React.ReactNode; desc: string }[] = [
    { role: 'staff', label: 'Phục vụ', icon: <LayoutGrid size={16} />, desc: 'Sơ đồ bàn & Order' },
    { role: 'kitchen', label: 'Bếp KDS', icon: <ChefHat size={16} />, desc: 'Chế biến món' },
    { role: 'admin', label: 'Quản trị', icon: <BarChart3 size={16} />, desc: 'Doanh thu & Hệ thống' },
  ];

  const visibleRoles = roles.filter(item =>
    canOpenWorkspace(currentUser?.role, item.role === 'admin' && currentUser?.role === 'manager' ? 'manager' : item.role),
  );

  return (
    <header
      className="df-header"
      style={{
        background: '#ffffff',
        borderBottom: '1px solid var(--border-light)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        boxShadow: '0 2px 8px rgba(151, 168, 122, 0.08)',
        transform: isHeaderHidden ? 'translateY(-100%)' : 'translateY(0)',
        transition: 'transform 0.25s ease',
      }}
    >
      <div className="container df-header-inner">
        {/* Cặp trái: Logo + Chọn chi nhánh + Chọn bàn QR */}
        <div className="df-header-left">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
              cursor: 'pointer',
              userSelect: 'none',
            }}
            onClick={() => switchRole('customer')}
          >
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 3px 10px rgba(219, 149, 88, 0.35)',
                flexShrink: 0,
              }}
            >
              <Utensils size={18} />
            </div>
            <span style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#533416' }}>
              Dine<span style={{ color: 'var(--primary)' }}>Flow</span>
            </span>
          </div>

          {/* Chi nhánh đang chọn */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => {
                setShowBranchMenu(!showBranchMenu);
                setShowTableMenu(false);
              }}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.76rem', padding: '5px 9px' }}
              title="Chọn chi nhánh hoạt động"
            >
              <MapPin size={13} color="var(--primary)" />
              <span style={{ fontWeight: 600, maxWidth: '115px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeBranch ? activeBranch.name.replace(' (Trụ sở)', '') : 'Chi nhánh'}
              </span>
              <ChevronDown size={13} />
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
                  width: '250px',
                  zIndex: 70,
                  overflow: 'hidden',
                }}
              >
                <div style={{ padding: '8px 12px', background: '#fdf7f6', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                  DANH SÁCH CHI NHÁNH
                </div>
                {branches
                  .filter(branch => currentRole === 'customer' || currentUser?.role === 'admin' || currentUser?.branchId === branch.id)
                  .map(branch => (
                    <div
                      key={branch.id}
                      onClick={() => {
                        setActiveBranchId(branch.id);
                        setShowBranchMenu(false);
                      }}
                      style={{
                        padding: '9px 12px',
                        cursor: 'pointer',
                        borderBottom: '1px solid #f9dede',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: branch.id === activeBranchId ? '#fcebeb' : '#ffffff',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.82rem', color: branch.id === activeBranchId ? 'var(--primary)' : '#4a0b12' }}>
                          {branch.name}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{branch.openHours}</div>
                      </div>
                      {branch.id === activeBranchId && <CheckCircle size={15} color="var(--primary)" />}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* Nút chuyển đổi vai trò (chỉ hiển thị cho nhân sự có quyền mở nhiều không gian làm việc) */}
        {visibleRoles.length > 0 && (
          <div className="df-role-switcher">
            {visibleRoles.map(item => {
              const isActive = currentRole === item.role || (item.role === 'admin' && currentRole === 'manager');
              return (
                <button
                  key={item.role}
                  onClick={() => switchRole(item.role === 'admin' && currentUser?.role === 'manager' ? 'manager' : item.role)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.78rem',
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? '#ffffff' : 'var(--text-muted)',
                    background: isActive ? 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)' : 'transparent',
                    boxShadow: isActive ? '0 2px 8px var(--primary-glow)' : 'none',
                    transition: 'all 0.2s ease',
                    whiteSpace: 'nowrap',
                  }}
                  title={item.desc}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Hành động bên phải: Số bàn QR + Trạng thái Realtime 8s + Chuông + Đăng nhập / Hồ sơ */}
        <div className="df-header-right">
          {/* Chọn bàn giả lập (khi ở chế độ khách) - đặt bên phải cạnh nút Đăng nhập */}
          {currentRole === 'customer' && (
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => {
                  setShowTableMenu(!showTableMenu);
                  setShowBranchMenu(false);
                }}
                className="btn btn-outline btn-sm"
                style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.76rem', padding: '5px 9px' }}
                title="Đổi mã QR / bàn khách đang ngồi"
              >
                <span>QR: <strong>{activeTable ? activeTable.name : 'Bàn 08'}</strong></span>
                <ChevronDown size={13} />
              </button>

              {showTableMenu && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    marginTop: '6px',
                    background: '#ffffff',
                    border: '1px solid var(--border-light)',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: 'var(--shadow-lg)',
                    width: '190px',
                    zIndex: 70,
                    maxHeight: '260px',
                    overflowY: 'auto',
                  }}
                >
                  <div style={{ padding: '8px 12px', background: '#FCF9EA', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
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
                          background: t.id === activeTableId ? '#FCF9EA' : '#ffffff',
                          borderBottom: '1px solid #FCF9EA',
                        }}
                      >
                        <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{t.name}</span>
                        {t.id === activeTableId && <CheckCircle size={15} color="var(--primary)" />}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* Badge đồng bộ Realtime 8s cho toàn bộ các role */}
          <button
            type="button"
            onClick={syncNow}
            className="df-hide-sm"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 10px',
              borderRadius: '999px',
              background: '#97A87A',
              border: '1px solid #A8BBA3',
              color: '#ffffff',
              fontSize: '0.72rem',
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
            title={`Tự động đồng bộ Realtime mỗi ${syncIntervalSeconds} giây (Cập nhật gần nhất: ${new Date(lastSyncedAt).toLocaleTimeString('vi-VN')}). Bấm để đồng bộ ngay!`}
          >
            <span
              className="pulse-animation"
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: '#FCF9EA',
                display: 'inline-block',
              }}
            />
            <span>Realtime {syncIntervalSeconds}s</span>
          </button>

          {/* Chuông gọi phục vụ */}
          {currentRole !== 'customer' && (
            <button
              onClick={onOpenCallInbox}
              style={{
                position: 'relative',
                padding: '7px',
                borderRadius: 'var(--radius-full)',
                background: pendingCalls.length > 0 ? '#fef2f2' : 'var(--bg-surface)',
                color: pendingCalls.length > 0 ? '#ef4444' : 'var(--text-muted)',
              }}
              title="Yêu cầu gọi nhân viên từ các bàn"
            >
              <Bell size={18} className={pendingCalls.length > 0 ? 'pulse-animation' : ''} />
              {pendingCalls.length > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-3px',
                    right: '-3px',
                    background: '#ef4444',
                    color: '#ffffff',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    width: '17px',
                    height: '17px',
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <div className="df-user-meta" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#4a0b12', maxWidth: '130px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {currentUser.name.split(' (')[0]}
                </span>
                <span style={{ fontSize: '0.68rem', color: 'var(--primary)', fontWeight: 700 }}>
                  {currentUser.role === 'customer'
                    ? 'Thành viên'
                    : currentUser.role === 'admin'
                    ? 'Admin'
                    : currentUser.role === 'manager'
                    ? 'Quản lý'
                    : currentUser.role === 'kitchen'
                    ? 'Bếp KDS'
                    : 'Phục vụ'}
                </span>
              </div>
              <button
                onClick={logout}
                className="btn btn-secondary btn-sm"
                style={{ padding: '5px 8px' }}
                title="Đăng xuất / Về trang chọn tài khoản"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => openLogin('restaurant')}
              className="btn btn-primary btn-sm"
              style={{ fontSize: '0.76rem', padding: '6px 11px' }}
            >
              <LogIn size={14} />
              <span>Đăng nhập</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
