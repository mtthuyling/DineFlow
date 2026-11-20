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
import {
  BarChart3,
  Store,
  LayoutGrid,
  UtensilsCrossed,
  Tag,
  Users,
  Award,
  FileText,
  LogOut,
  MapPin,
  ChevronRight,
  Shield,
} from 'lucide-react';

export const GiaoDienQuanTri: React.FC = () => {
  const { currentUser, logout, activeBranchId } = useAuth();
  const { branches } = useRestaurant();
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'branches' | 'tables' | 'menu' | 'vouchers' | 'staff' | 'customers' | 'logs'
  >('dashboard');

  const currentBranch = branches.find(b => b.id === activeBranchId) || branches[0];

  const menuItems = [
    { key: 'dashboard', label: 'Tổng quan & Doanh thu', icon: <BarChart3 size={18} /> },
    { key: 'branches', label: 'Quản lý Chi nhánh', icon: <Store size={18} /> },
    { key: 'tables', label: 'Quản lý Bàn & Mã QR', icon: <LayoutGrid size={18} /> },
    { key: 'menu', label: 'Thực đơn & Món ăn', icon: <UtensilsCrossed size={18} /> },
    { key: 'vouchers', label: 'Mã ưu đãi & Voucher', icon: <Tag size={18} /> },
    { key: 'staff', label: 'Nhân sự & Phân quyền', icon: <Users size={18} /> },
    { key: 'customers', label: 'Khách hàng CRM & Đánh giá', icon: <Award size={18} /> },
    { key: 'logs', label: 'Nhật ký hoạt động', icon: <FileText size={18} /> },
  ];

  return (
    <div style={{ display: 'flex', minHeight: 'calc(100vh - var(--header-height))', background: '#faf7f2' }}>
      {/* Sidebar màu xanh lá sẫm sang trọng như trong ảnh mẫu thiết kế */}
      <aside
        style={{
          width: '260px',
          background: '#133e2c',
          color: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flexShrink: 0,
          boxShadow: '4px 0 16px rgba(0,0,0,0.06)',
          zIndex: 30,
        }}
      >
        <div>
          {/* Header Sidebar */}
          <div style={{ padding: '20px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                }}
              >
                <Shield size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1rem', letterSpacing: '-0.02em' }}>
                  DineFlow <span style={{ color: '#f59e0b', fontSize: '0.75rem' }}>Admin</span>
                </div>
                <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Quản trị hệ thống F&B</div>
              </div>
            </div>

            <div style={{ marginTop: '12px', background: 'rgba(255,255,255,0.08)', padding: '6px 10px', borderRadius: '6px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <MapPin size={13} color="#f59e0b" />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {currentBranch?.name.split(' (')[0]}
              </span>
            </div>
          </div>

          {/* Danh sách Menu Items */}
          <nav style={{ padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {menuItems.map(item => {
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key as any)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '0.86rem',
                    fontWeight: isActive ? 800 : 500,
                    color: isActive ? '#ffffff' : 'rgba(255,255,255,0.75)',
                    background: isActive ? 'linear-gradient(135deg, #f97316, #ea580c)' : 'transparent',
                    boxShadow: isActive ? '0 2px 8px rgba(249, 115, 22, 0.35)' : 'none',
                    textAlign: 'left',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                  {isActive && <ChevronRight size={14} />}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Info Footer */}
        <div style={{ padding: '16px 20px', borderTop: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.15)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.85rem' }}>{currentUser?.name || 'Quản trị viên'}</div>
              <div style={{ fontSize: '0.72rem', color: '#f59e0b' }}>Toàn quyền hệ thống</div>
            </div>
            <button
              onClick={logout}
              style={{ color: 'rgba(255,255,255,0.7)', padding: '6px' }}
              title="Đăng xuất"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Body */}
      <main style={{ flex: 1, padding: '28px', overflowY: 'auto' }}>
        <div className="container" style={{ maxWidth: '1100px', margin: 0, padding: 0 }}>
          {activeTab === 'dashboard' && <BaoCaoDoanhThu />}
          {activeTab === 'branches' && <QuanLyChiNhanh />}
          {activeTab === 'tables' && <QuanLyBanVaMaQR />}
          {activeTab === 'menu' && <QuanLyMonAn />}
          {activeTab === 'vouchers' && <QuanLyVoucher />}
          {activeTab === 'staff' && <QuanLyNhanSu />}
          {activeTab === 'customers' && <QuanLyKhachHang />}
          {activeTab === 'logs' && <NhatKyHoatDong />}
        </div>
      </main>
    </div>
  );
};
