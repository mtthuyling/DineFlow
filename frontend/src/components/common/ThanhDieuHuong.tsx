import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRestaurant } from '../../context/RestaurantContext';
import {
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
import { DineFlowLogo } from './DineFlowLogo';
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
  const { branches, staffCalls, tables, activeTableId, setActiveTableId } = useRestaurant();
  const [showBranchMenu, setShowBranchMenu] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const [hasBoundTable, setHasBoundTable] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('table')) || sessionStorage.getItem('df_qr_table_bound') === 'true';
    } catch {
      return false;
    }
  });
  const [customerView, setCustomerView] = useState<'home' | 'menu' | 'promos' | 'stores' | 'tracking'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('table') ? 'menu' : 'home';
    } catch {
      return 'home';
    }
  });
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    const syncBound = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        setHasBoundTable(Boolean(params.get('table')) || sessionStorage.getItem('df_qr_table_bound') === 'true');
      } catch {
        setHasBoundTable(false);
      }
    };
    const syncView = (ev: Event) => {
      const next = (ev as CustomEvent<'home' | 'menu' | 'promos' | 'stores' | 'tracking'>).detail;
      if (next === 'home' || next === 'menu' || next === 'promos' || next === 'stores' || next === 'tracking') {
        setCustomerView(next);
      }
    };
    window.addEventListener('df:qr-table-updated', syncBound);
    window.addEventListener('df:customer-view-changed', syncView);
    return () => {
      window.removeEventListener('df:qr-table-updated', syncBound);
      window.removeEventListener('df:customer-view-changed', syncView);
    };
  }, []);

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
    canOpenWorkspace(currentUser, item.role === 'admin' && !canOpenWorkspace(currentUser, 'admin') ? 'manager' : item.role),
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
            title="Về Trang chủ DineFlow"
            onClick={() => {
              setShowBranchMenu(false);
              setShowTableMenu(false);
              switchRole('customer');
              setCustomerView('home');
              window.dispatchEvent(new CustomEvent('df:customer-view', { detail: 'home' }));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <DineFlowLogo size={38} rounded="rounded" />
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
                  width: 'min(250px, calc(100vw - 24px))',
                  zIndex: 70,
                  overflow: 'hidden',
                }}
              >
                <div style={{ padding: '8px 12px', background: '#fdf7f6', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                  DANH SÁCH CHI NHÁNH
                </div>
                {branches
                  .filter(branch => currentRole === 'customer' || currentRole === 'admin' || currentUser?.branchId === branch.id)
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

        {/* Thanh chuyển trang tách biệt (Trang chủ | Thực đơn) cho khách hàng giống mẫu OTTO */}
        {currentRole === 'customer' && visibleRoles.length === 0 && (
          <nav className="df-hide-sm" aria-label="Điều hướng trang khách hàng" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {(
              [
                { id: 'home', label: 'Trang chủ' },
                { id: 'menu', label: 'Thực đơn' },
                { id: 'promos', label: 'Ưu đãi' },
                { id: 'stores', label: 'Cửa hàng' },
              ] as const
            ).map(item => {
              const active = customerView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('df:customer-view', { detail: item.id }))}
                  style={{
                    padding: '7px 16px',
                    borderRadius: 'var(--radius-full)',
                    border: 'none',
                    fontSize: '0.84rem',
                    fontWeight: active ? 700 : 600,
                    background: active ? 'var(--primary)' : 'transparent',
                    color: active ? '#ffffff' : 'var(--text-muted)',
                    boxShadow: active ? '0 3px 10px var(--primary-glow)' : 'none',
                    cursor: 'pointer',
                    transition: 'all 0.16s ease',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}

        {/* Nút chuyển đổi vai trò (chỉ hiển thị cho nhân sự có quyền mở nhiều không gian làm việc) */}
        {visibleRoles.length > 0 && (
          <div className="df-role-switcher">
            {visibleRoles.map(item => {
              const workspace = item.role === 'admin' && !canOpenWorkspace(currentUser, 'admin') ? 'manager' : item.role;
              const isActive = currentRole === workspace;
              return (
                <button
                  key={item.role}
                  onClick={() => switchRole(workspace)}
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
          {/* Chỉ hiển thị nút đổi bàn QR sau khi khách đã quét mã QR gắn bàn */}
          {currentRole === 'customer' && hasBoundTable && (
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
                <span>QR: <strong>{activeTable ? activeTable.name : 'Bàn 01'}</strong></span>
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
                  {currentRole === 'customer'
                    ? 'Thành viên'
                    : currentRole === 'admin'
                      ? 'Admin'
                      : currentRole === 'manager'
                        ? 'Quản lý'
                        : currentRole === 'kitchen'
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
