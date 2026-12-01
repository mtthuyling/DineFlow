import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TrangDangNhap } from './components/auth/TrangDangNhap';
import { DineFlowLogo } from './components/common/DineFlowLogo';
import { TableSessionProvider } from './features/customer/TableSession';
import { RestShell } from './features/shared/RestShell';
import './App.css';
function Verification() {
  const auth = useAuth();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setMessage(success);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không thể thực hiện.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="df-app">
      <section className="df-panel df-verification">
        <DineFlowLogo size={64} />
        <h1>Xác minh email</h1>
        <p>
          Hãy mở thư xác minh Firebase trước khi vào bàn hoặc workspace nhân viên. Việc xác minh
          không tự cấp quyền làm việc; Admin quản lý quyền trong Laravel.
        </p>
        <div className="df-actions">
          <button
            disabled={busy}
            className="df-primary"
            onClick={() => run(auth.checkVerification, 'Đã cập nhật xác minh.')}
          >
            Tôi đã xác minh
          </button>
          <button
            disabled={busy}
            onClick={() => run(auth.sendVerification, 'Đã gửi email xác minh.')}
          >
            Gửi lại email
          </button>
          <button disabled={busy} onClick={() => run(auth.logout, '')}>
            Đăng xuất
          </button>
        </div>
        {(message || auth.authError) && <p role="status">{message || auth.authError}</p>}
      </section>
    </main>
  );
}
function AuthGate() {
  const auth = useAuth();
  if (auth.loading)
    return (
      <main className="df-app df-state" role="status" style={{ minHeight: '100dvh' }}>
        Đang kết nối DineFlow…
      </main>
    );
  if (auth.verificationRequired) return <Verification />;
  if (auth.isLoginPage) return <TrangDangNhap />;
  return (
    <TableSessionProvider>
      <RestShell key={`${auth.currentUser?.id ?? 'guest'}:${auth.currentRole}`} />
    </TableSessionProvider>
  );
}
export function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}
export default App;
