import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { RestaurantProvider } from './context/RestaurantContext';
import { ThanhDieuHuong } from './components/common/ThanhDieuHuong';
import { GiaoDienKhachHang } from './components/customer/GiaoDienKhachHang';
import { GiaoDienNhanVien } from './components/staff/GiaoDienNhanVien';
import { ManHinhBepKDS } from './components/kitchen/ManHinhBepKDS';
import { GiaoDienQuanTri } from './components/admin/GiaoDienQuanTri';
import { YeuCauGoiPhucVu } from './components/staff/YeuCauGoiPhucVu';
import { TrangDangNhap } from './components/auth/TrangDangNhap';
import { canOpenWorkspace } from './lib/authProfile';

const MainContent: React.FC = () => {
  const { currentRole: workspace, currentUser } = useAuth();
  const currentRole = canOpenWorkspace(currentUser, workspace) ? workspace : 'customer';
  const [isCallInboxOpen, setIsCallInboxOpen] = useState(false);

  return (
    <div
      className="df-web-frame"
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
      }}
    >
      {/* Navbar toàn hệ thống (ẩn trong không gian Quản trị Admin/Manager để gọn gàng) */}
      {currentRole !== 'admin' && currentRole !== 'manager' && (
        <ThanhDieuHuong onOpenCallInbox={() => setIsCallInboxOpen(true)} />
      )}

      {/* Body nội dung theo vai trò */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {currentRole === 'customer' && <GiaoDienKhachHang />}

        {currentRole === 'staff' && (
          <GiaoDienNhanVien onOpenCallInbox={() => setIsCallInboxOpen(true)} />
        )}

        {currentRole === 'kitchen' && <ManHinhBepKDS />}

        {(currentRole === 'admin' || currentRole === 'manager') && (
          <GiaoDienQuanTri />
        )}
      </div>

      {/* Drawer gọi nhân viên phục vụ (chỉ cho Phục vụ / Quản lý / Admin, chặn Bếp & Khách hàng) */}
      {(currentRole === 'staff' || currentRole === 'admin' || currentRole === 'manager') && (
        <YeuCauGoiPhucVu
          isOpen={isCallInboxOpen}
          onClose={() => setIsCallInboxOpen(false)}
        />
      )}
    </div>
  );
};

function AuthGate() {
  const { loading, isLoginPage } = useAuth();
  if (loading) return <main role="status" style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', color: '#DB9558', background: '#FCF9EA' }}>Đang kết nối DineFlow…</main>;
  if (isLoginPage) return <TrangDangNhap />;
  return <RestaurantProvider><MainContent /></RestaurantProvider>;
}

export function App() {
  return <AuthProvider><AuthGate /></AuthProvider>;
}

export default App;
