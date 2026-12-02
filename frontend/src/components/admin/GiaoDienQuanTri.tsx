import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { BaoCaoDoanhThu } from './BaoCaoDoanhThu';
import { QuanLyChiNhanh } from './QuanLyChiNhanh';
import { QuanLyBanVaMaQR } from './QuanLyBanVaMaQR';
import { QuanLyMonAn } from './QuanLyMonAn';
import { QuanLyVoucher } from './QuanLyVoucher';
import { QuanLyNhanSu } from './QuanLyNhanSu';
import { QuanLyKhachHang } from './QuanLyKhachHang';
import { NhatKyHoatDong } from './NhatKyHoatDong';
import { CaiDatHeThong } from './CaiDatHeThong';
import { QuanLyDonHangAdmin } from './QuanLyDonHangAdmin';
import { ThanhToanDonHangModal } from '../customer/ThanhToanDonHangModal';
import { DineFlowLogo } from '../common/DineFlowLogo';
import { Order } from '../../types';
import {
  LayoutDashboard,
  ShoppingBag,
  Store,
  LayoutGrid,
  UtensilsCrossed,
  TicketPercent,
  Users,
  UserCheck,
  FileText,
  Settings,
  LogOut,
  ChevronRight,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
} from 'lucide-react';

export type AdminTabKey =
  | 'dashboard'
  | 'orders'
  | 'tables'
  | 'menu'
  | 'branches'
  | 'vouchers'
  | 'customers'
  | 'staff'
  | 'settings'
  | 'logs';

interface NavGroup {
  section: string;
  items: {
    key: AdminTabKey;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }[];
}

export const GiaoDienQuanTri: React.FC = () => {
  const { currentUser, logout, activeBranchId } = useAuth();
  const { branches } = useRestaurant();
  const [activeTab, setActiveTab] = useState<AdminTabKey>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orderForPayment, setOrderForPayment] = useState<Order | null>(null);

  const currentBranch = branches.find(b => b.id === activeBranchId) || branches[0];

  const navGroups: NavGroup[] = [
    {
      section: 'VẬN HÀNH & BÁN HÀNG',
      items: [
        {
          key: 'dashboard',
          label: 'Tổng quan hệ thống',
          subtitle: 'Chỉ số, biểu đồ & cảnh báo',
          icon: <LayoutDashboard size={17} />,
        },
        {
          key: 'orders',
          label: 'Quản lý đơn hàng',
          subtitle: 'Tại bàn, phục vụ & thanh toán',
          icon: <ShoppingBag size={17} />,
        },
        {
          key: 'tables',
          label: 'Quản lý bàn & Mã QR',
          subtitle: 'Sơ đồ bàn, khu vực & in QR',
          icon: <LayoutGrid size={17} />,
        },
      ],
    },
    {
      section: 'SẢN PHẨM & CHI NHÁNH',
      items: [
        {
          key: 'menu',
          label: 'Thực đơn & Topping',
          subtitle: 'Danh mục, giá & trạng thái món',
          icon: <UtensilsCrossed size={17} />,
        },
        {
          key: 'branches',
          label: 'Chuỗi chi nhánh',
          subtitle: 'Cơ sở, giờ mở cửa & hotline',
          icon: <Store size={17} />,
        },
        {
          key: 'vouchers',
          label: 'Chương trình khuyến mãi',
          subtitle: 'Giảm giá món, toàn menu & mã voucher',
          icon: <TicketPercent size={17} />,
        },
      ],
    },
    {
      section: 'BÁO CÁO & KHÁCH HÀNG',
      items: [
        {
          key: 'customers',
          label: 'Quản lý khách hàng',
          subtitle: 'Hạng thẻ, điểm thưởng & đánh giá',
          icon: <UserCheck size={17} />,
        },
        {
          key: 'staff',
          label: 'Nhân sự & Phân quyền',
          subtitle: 'Tài khoản RBAC & phân công',
          icon: <Users size={17} />,
        },
        {
          key: 'settings',
          label: 'Cài đặt hệ thống',
          subtitle: 'Thương hiệu, chi nhánh & AI',
          icon: <Settings size={17} />,
        },
        {
          key: 'logs',
          label: 'Nhật ký hệ thống',
          subtitle: 'Lịch sử hoạt động & kiểm toán',
          icon: <FileText size={17} />,
        },
      ],
    },
  ];

  const userInitial = (currentUser?.name || 'T').trim().charAt(0).toUpperCase();

  return (
    <div className={`df-admin-layout ${mobileMenuOpen ? 'mobile-menu-active' : ''}`}>
      {/* Sidebar phong cách HQ hiện đại với bộ màu ấm hiện tại (#FCF9EA, #97A87A, #A8BBA3, #DB9558) */}
      <aside
        className="df-admin-sidebar"
        style={{
          width: collapsed ? '82px' : '278px',
          transition: 'width 0.2s ease',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          {/* Header Sidebar: DINEFLOW HQ + Badge ADMIN */}
          <div
            className="df-admin-sidebar-header"
            style={{
              padding: collapsed ? '16px 12px' : '18px 18px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'space-between',
              gap: '10px',
              borderBottom: '1px solid #FCF9EA',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '11px', minWidth: 0 }}>
              {/* Nút mở menu 3 gạch tối giản nằm bên trái cùng hàng với DINEFLOW HQ (chỉ hiện trên mobile) */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(prev => !prev)}
                className="df-show-sm"
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: mobileMenuOpen ? '#FCF9EA' : 'transparent',
                  color: '#533416',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? 'Đóng menu quản trị' : 'Mở menu quản trị'}
                title={mobileMenuOpen ? 'Đóng menu' : 'Mở menu quản trị'}
              >
                {mobileMenuOpen ? <X size={22} strokeWidth={2.2} /> : <Menu size={22} strokeWidth={2.2} />}
              </button>

              <DineFlowLogo size={40} rounded="circle" />

              {!collapsed && (
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      style={{
                        fontWeight: 900,
                        fontSize: '0.96rem',
                        letterSpacing: '-0.01em',
                        color: '#533416',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      DINEFLOW HQ
                    </span>
                    <span
                      style={{
                        background: '#FCF9EA',
                        color: '#DB9558',
                        border: '1px solid #A8BBA3',
                        fontSize: '0.62rem',
                        fontWeight: 800,
                        padding: '1px 7px',
                        borderRadius: '999px',
                        letterSpacing: '0.03em',
                      }}
                    >
                      {currentUser?.role === 'manager' ? 'MANAGER' : 'ADMIN'}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: '0.67rem',
                      fontWeight: 700,
                      color: '#7b5b3c',
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                      marginTop: '1px',
                    }}
                  >
                    TỔNG QUẢN TRỊ CHUỖI
                  </div>
                </div>
              )}
            </div>

            {!collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="df-hide-sm"
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '7px',
                  border: '1px solid #A8BBA3',
                  background: '#FCF9EA',
                  color: '#7b5b3c',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
                title="Thu gọn thanh bên"
              >
                <PanelLeftClose size={15} />
              </button>
            )}

            {/* Nút đăng xuất nhanh trên mobile (vì đã ẩn thanh điều hướng chung phía trên) */}
            <button
              type="button"
              onClick={logout}
              className="df-show-sm"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                border: '1px solid #A8BBA3',
                background: '#FCF9EA',
                color: '#7b5b3c',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
              title="Đăng xuất"
            >
              <LogOut size={16} />
            </button>
          </div>

          {collapsed && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0' }} className="df-hide-sm">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '7px',
                  border: '1px solid #A8BBA3',
                  background: '#FCF9EA',
                  color: '#DB9558',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Mở rộng thanh bên"
              >
                <PanelLeftOpen size={15} />
              </button>
            </div>
          )}

          {/* Danh sách điều hướng chia theo nhóm giống hình mẫu */}
          <nav className={`df-admin-nav ${mobileMenuOpen ? 'mobile-open' : ''}`} style={{ flex: 1, overflowY: 'auto' }}>
            {navGroups.map(group => (
              <div key={group.section} className="df-admin-nav-group">
                {!collapsed && (
                  <div className="df-admin-nav-section-title">
                    {group.section}
                  </div>
                )}
                <div className="df-admin-nav-group-items">
                  {group.items.map(item => {
                    const isActive = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.key);
                          setMobileMenuOpen(false);
                        }}
                        className={`df-admin-nav-btn ${isActive ? 'active' : ''}`}
                        title={`${item.label} — ${item.subtitle}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: collapsed ? 'center' : 'space-between',
                          gap: '10px',
                          padding: collapsed ? '10px' : '10px 12px',
                          borderRadius: '14px',
                          textAlign: 'left',
                          transition: 'all 0.18s ease',
                          background: isActive
                            ? 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)'
                            : 'transparent',
                          color: isActive ? '#ffffff' : '#533416',
                          boxShadow: isActive ? '0 6px 16px rgba(219, 149, 88, 0.25)' : 'none',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '11px', minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              width: '34px',
                              height: '34px',
                              borderRadius: '10px',
                              background: isActive ? 'rgba(255, 246, 218, 0.22)' : '#FCF9EA',
                              border: isActive ? '1px solid rgba(255, 246, 218, 0.35)' : '1px solid #FCF9EA',
                              color: isActive ? '#ffffff' : '#DB9558',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {item.icon}
                          </div>

                          {!collapsed && (
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  fontWeight: isActive ? 800 : 700,
                                  fontSize: '0.84rem',
                                  color: isActive ? '#ffffff' : '#533416',
                                  lineHeight: 1.25,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {item.label}
                              </div>
                              <div
                                className="df-admin-nav-subtitle"
                                style={{
                                  fontSize: '0.7rem',
                                  color: isActive ? 'rgba(255, 246, 218, 0.92)' : '#7b5b3c',
                                  marginTop: '2px',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {item.subtitle}
                              </div>
                            </div>
                          )}
                        </div>

                        {!collapsed && isActive && (
                          <ChevronRight size={15} className="df-admin-chevron" style={{ flexShrink: 0, opacity: 0.9 }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* User Info Card dưới đáy Sidebar giống hình mẫu */}
        <div
          className="df-admin-sidebar-footer"
          style={{
            padding: '12px',
            borderTop: '1px solid #FCF9EA',
            background: '#ffffff',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'space-between',
              gap: '10px',
              padding: collapsed ? '8px' : '10px 12px',
              borderRadius: '14px',
              background: '#FCF9EA',
              border: '1px solid #A8BBA3',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  background: '#FCF9EA',
                  border: '1px solid #A8BBA3',
                  color: '#DB9558',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {userInitial}
              </div>

              {!collapsed && (
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      color: '#533416',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {currentUser?.name?.split(' (')[0] || 'Tổng Quản Trị Hệ Thống'}
                  </div>
                  <div
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: '#164e63',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      marginTop: '1px',
                    }}
                  >
                    <ShieldCheck size={12} color="#DB9558" />
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {currentUser?.role === 'manager'
                        ? currentBranch?.name.split(' (')[0]
                        : 'Toàn Hệ Thống'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {!collapsed && (
              <button
                type="button"
                onClick={logout}
                style={{
                  color: '#7b5b3c',
                  padding: '6px',
                  borderRadius: '8px',
                  flexShrink: 0,
                }}
                title="Đăng xuất"
              >
                <LogOut size={15} />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Body */}
      <main className="df-admin-main">
        <div className="container" style={{ maxWidth: '1220px', margin: '0 auto', padding: 0 }}>
          {activeTab === 'dashboard' && (
            <BaoCaoDoanhThu
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}
          {activeTab === 'orders' && (
            <QuanLyDonHangAdmin
              onOpenPayment={(ord) => setOrderForPayment(ord)}
            />
          )}
          {activeTab === 'branches' && <QuanLyChiNhanh />}
          {activeTab === 'tables' && <QuanLyBanVaMaQR />}
          {activeTab === 'menu' && <QuanLyMonAn />}
          {activeTab === 'vouchers' && <QuanLyVoucher />}
          {activeTab === 'staff' && <QuanLyNhanSu />}
          {activeTab === 'customers' && <QuanLyKhachHang />}
          {activeTab === 'settings' && <CaiDatHeThong />}
          {activeTab === 'logs' && <NhatKyHoatDong />}
        </div>

        {orderForPayment && (
          <ThanhToanDonHangModal
            isOpen={!!orderForPayment}
            onClose={() => setOrderForPayment(null)}
            order={orderForPayment}
          />
        )}
      </main>
    </div>
  );
};
