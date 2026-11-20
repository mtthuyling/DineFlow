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
import { Smartphone, Monitor } from 'lucide-react';
import { canOpenWorkspace } from './lib/authProfile';

const MainContent: React.FC = () => {
  const { currentRole: workspace, currentUser } = useAuth();
  const currentRole = canOpenWorkspace(currentUser?.role, workspace) ? workspace : 'customer';
  const [isCallInboxOpen, setIsCallInboxOpen] = useState(false);
  const [customerMobileFrame, setCustomerMobileFrame] = useState(false);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Navbar toàn hệ thống */}
      <ThanhDieuHuong
        onOpenCallInbox={() => setIsCallInboxOpen(true)}
      />

      {/* Body nội dung theo vai trò */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {currentRole === 'customer' && (
          <div>
            {/* Thanh điều khiển chế độ xem điện thoại (Preview Frame) */}
            <div
              style={{
                background: '#f1f5f9',
                padding: '6px 16px',
                borderBottom: '1px solid var(--border-light)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '12px',
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
              }}
            >
              <span>Chế độ hiển thị E-Menu:</span>
              <button
                onClick={() => setCustomerMobileFrame(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontWeight: !customerMobileFrame ? 700 : 500,
                  color: !customerMobileFrame ? 'var(--primary)' : 'var(--text-muted)',
                }}
              >
                <Monitor size={14} /> Toàn màn hình
              </button>
              <span>|</span>
              <button
                onClick={() => setCustomerMobileFrame(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontWeight: customerMobileFrame ? 700 : 500,
                  color: customerMobileFrame ? 'var(--primary)' : 'var(--text-muted)',
                }}
              >
                <Smartphone size={14} /> Khung Smartphone di động (390px)
              </button>
            </div>

            {customerMobileFrame ? (
              <div
                style={{
                  padding: '24px 0',
                  background: '#334155',
                  minHeight: 'calc(100vh - 105px)',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'flex-start',
                }}
              >
                <div
                  style={{
                    width: '390px',
                    minHeight: '844px',
                    background: '#ffffff',
                    borderRadius: '36px',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 10px #0f172a',
                    overflow: 'hidden',
                    position: 'relative',
                  }}
                >
                  <GiaoDienKhachHang />
                </div>
              </div>
            ) : (
              <GiaoDienKhachHang />
            )}
          </div>
        )}

        {currentRole === 'staff' && (
          <GiaoDienNhanVien onOpenCallInbox={() => setIsCallInboxOpen(true)} />
        )}

        {currentRole === 'kitchen' && (
          <ManHinhBepKDS />
        )}

        {(currentRole === 'admin' || currentRole === 'manager') && (
          <GiaoDienQuanTri />
        )}
      </div>

      {/* Drawer gọi nhân viên phục vụ */}
      <YeuCauGoiPhucVu
        isOpen={isCallInboxOpen}
        onClose={() => setIsCallInboxOpen(false)}
      />
    </div>
  );
};

function AuthGate() {
  const { loading, isLoginPage } = useAuth();
  if (loading) return <main role="status" style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', color: '#285342', background: '#fffcf8' }}>Đang kết nối DineFlow…</main>;
  if (isLoginPage) return <TrangDangNhap />;
  return <RestaurantProvider><MainContent /></RestaurantProvider>;
}

export function App() {
  return <AuthProvider><AuthGate /></AuthProvider>;
}

export default App;
