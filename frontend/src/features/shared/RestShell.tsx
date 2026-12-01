import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import {
  Home,
  Utensils,
  ShoppingBag,
  CreditCard,
  UserRound,
  LayoutDashboard,
  Users,
  BarChart3,
  ChefHat,
  CheckCircle,
  Clock,
  Table2,
  Settings,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { DineFlowLogo } from '../../components/common/DineFlowLogo';
import { availableWorkspace } from '../../lib/apiProfile';
import type { UserRole } from '../../types';
import { useTableSession } from '../customer/TableSession';
import { useResource, type Page, type Row } from './apiHooks';
import { Heading, Status } from './ui';
import { workspaceNames, PersonalPage } from './PersonalPage';
import { NativeLifecycle } from './NativeLifecycle';
const CustomerHome = lazy(() =>
  import('../customer/CustomerHome').then((m) => ({ default: m.CustomerHome })),
);
const MenuPanel = lazy(() =>
  import('../customer/MenuPanel').then((m) => ({ default: m.MenuPanel })),
);
const CustomerOrders = lazy(() =>
  import('../customer/CustomerOrders').then((m) => ({ default: m.CustomerOrders })),
);
const AdminDashboard = lazy(() =>
  import('../admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
);
const PersonnelPage = lazy(() =>
  import('../personnel/PersonnelPage').then((m) => ({ default: m.PersonnelPage })),
);
import { CatalogAdmin, RestaurantSettings } from '../admin/CatalogAdmin';
const RevenueReport = lazy(() =>
  import('../admin/RevenueReport').then((m) => ({ default: m.RevenueReport })),
);
const StaffApprovals = lazy(() =>
  import('../admin/StaffApprovals').then((m) => ({ default: m.StaffApprovals })),
);
const TablesPanel = lazy(() =>
  import('../operations/TablesPanel').then((m) => ({ default: m.TablesPanel })),
);
const OrderBoard = lazy(() =>
  import('../operations/OrderBoard').then((m) => ({ default: m.OrderBoard })),
);
const ServiceDesk = lazy(() =>
  import('../operations/ServiceDesk').then((m) => ({ default: m.ServiceDesk })),
);
const MenuAvailability = lazy(() =>
  import('../operations/MenuAvailability').then((m) => ({ default: m.MenuAvailability })),
);

type Tab = { id: string; label: string; icon: ComponentType<{ size?: number }> };
const navigation: Record<UserRole, Tab[]> = {
  customer: [
    { id: 'home', label: 'Trang chủ', icon: Home },
    { id: 'menu', label: 'Thực đơn', icon: Utensils },
    { id: 'orders', label: 'Đơn của bàn', icon: ShoppingBag },
    { id: 'payments', label: 'Thanh toán', icon: CreditCard },
    { id: 'personal', label: 'Cá nhân', icon: UserRound },
  ],
  staff: [
    { id: 'home', label: 'Trang chủ', icon: Home },
    { id: 'tables', label: 'Quản lý bàn', icon: Table2 },
    { id: 'orders', label: 'Đơn hàng', icon: ShoppingBag },
    { id: 'payments', label: 'Thanh toán', icon: CreditCard },
    { id: 'personal', label: 'Cá nhân', icon: UserRound },
  ],
  kitchen: [
    { id: 'home', label: 'Trang chủ', icon: Home },
    { id: 'queue', label: 'Hàng chờ', icon: Clock },
    { id: 'preparing', label: 'Đang chế biến', icon: ChefHat },
    { id: 'completed', label: 'Hoàn thành', icon: CheckCircle },
    { id: 'personal', label: 'Cá nhân', icon: UserRound },
  ],
  admin: [
    { id: 'home', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'personnel', label: 'Nhân viên', icon: Users },
    { id: 'menu', label: 'Thực đơn', icon: Utensils },
    { id: 'reports', label: 'Báo cáo', icon: BarChart3 },
    { id: 'personal', label: 'Cá nhân', icon: UserRound },
  ],
  manager: [
    { id: 'home', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'tables', label: 'Bàn', icon: Table2 },
    { id: 'orders', label: 'Đơn hàng', icon: ShoppingBag },
    { id: 'reports', label: 'Báo cáo', icon: BarChart3 },
    { id: 'personal', label: 'Cá nhân', icon: UserRound },
  ],
};
export function RestShell() {
  const auth = useAuth();
  const { currentRole: role, currentUser: user, activeBranchId: branch } = auth;
  const table = useTableSession();
  const tabs = navigation[role];
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const [tab, setTab] = useState('home');
  const [offline, setOffline] = useState(!navigator.onLine);
  const [toast, setToast] = useState('');
  const branchData = useResource<Page>(role === 'admin' ? 'admin/branches' : 'branches', {
    public: role !== 'admin',
    allPages: true,
  });
  const known = branchData.data?.data ?? [];
  const branches: Row[] =
    role === 'customer' || role === 'admin'
      ? known
      : (user?.roleBranchIds?.[role] ?? []).map(
          (id) => known.find((b) => b.id === id) ?? { id, name: id },
        );
  const scopeKey = JSON.stringify(branches.map((b) => b.id));
  useEffect(() => {
    if (branches.length && !branches.some((b) => b.id === branch))
      auth.setActiveBranchId(branches[0].id);
  }, [scopeKey, branch, role]);
  useEffect(() => {
    if (table.locator && role === 'customer') auth.setActiveBranchId(table.locator.branch);
  }, [table.locator?.branch, role]);
  useEffect(() => {
    const network = () =>
      setOffline(!navigator.onLine || document.documentElement.dataset.offline === 'true');
    const notification = (event: Event) => setToast(String((event as CustomEvent).detail));
    const updated = () => branchData.refresh();
    const back = (event: Event) => {
      if (tab !== 'home') {
        event.preventDefault();
        setTab('home');
      }
    };
    window.addEventListener('online', network);
    window.addEventListener('offline', network);
    window.addEventListener('dineflow:network', network);
    window.addEventListener('dineflow:toast', notification);
    window.addEventListener('dineflow:branches-updated', updated);
    window.addEventListener('dineflow:back', back);
    return () => {
      window.removeEventListener('online', network);
      window.removeEventListener('offline', network);
      window.removeEventListener('dineflow:network', network);
      window.removeEventListener('dineflow:toast', notification);
      window.removeEventListener('dineflow:branches-updated', updated);
      window.removeEventListener('dineflow:back', back);
    };
  }, [tab]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 6500);
    return () => clearTimeout(timer);
  }, [toast]);
  const deskBadge = useResource<{ data: Row }>(
    role === 'staff' && branch ? `branches/${encodeURIComponent(branch)}/service-desk` : null,
    { poll: 15000 },
  );
  const badge =
    (deskBadge.data?.data.participants?.length ?? 0) +
    (deskBadge.data?.data.support?.length ?? 0) +
    (deskBadge.data?.data.payments?.length ?? 0);
  const navigate = (next: string) => {
    setTab(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const canChoose = user
    ? (['customer', ...(user.roles ?? []).filter((r) => r !== 'customer')] as UserRole[]).filter(
        (r) => availableWorkspace(user, r),
      )
    : (['customer'] as UserRole[]);
  let content;
  if (tab === 'personal') content = <PersonalPage branches={branches} />;
  else if (role === 'customer')
    content =
      tab === 'home' ? (
        <CustomerHome onMenu={() => navigate('menu')} />
      ) : tab === 'menu' ? (
        <MenuPanel branch={table.locator?.branch ?? branch} onOrders={() => navigate('orders')} />
      ) : (
        <CustomerOrders payments={tab === 'payments'} />
      );
  else if (role === 'kitchen')
    content =
      tab === 'availability' ? (
        <MenuAvailability branch={branch} />
      ) : (
        <>
          {tab === 'home' && (
            <section className="df-workspace-banner">
              <span className="df-eyebrow">KITCHEN DISPLAY SYSTEM</span>
              <h1>
                Bếp sẵn sàng,
                <br />
                phục vụ đúng nhịp.
              </h1>
              <p>Ưu tiên đơn đang chờ và cập nhật từng món ngay khi hoàn thành.</p>
              <button onClick={() => navigate('availability')}>Món đang bán / tạm hết</button>
            </section>
          )}
          <OrderBoard
            key={tab}
            branch={branch}
            view="kitchen"
            initialStatus={
              tab === 'preparing' ? 'preparing' : tab === 'completed' ? 'completed' : 'received'
            }
          />
        </>
      );
  else if (role === 'staff')
    content =
      tab === 'tables' ? (
        <TablesPanel branch={branch} onOrder={() => navigate('menu')} />
      ) : tab === 'menu' ? (
        <>
          <button onClick={() => navigate('tables')}>Về quản lý bàn</button>
          <MenuPanel branch={branch} onOrders={() => navigate('orders')} />
        </>
      ) : tab === 'payments' ? (
        <ServiceDesk branch={branch} />
      ) : tab === 'queue' ? (
        <OrderBoard branch={branch} view="queue" />
      ) : (
        <>
          {tab === 'home' && (
            <section className="df-workspace-banner">
              <span className="df-eyebrow">PHỤC VỤ • DINEFLOW</span>
              <h1>
                Mọi bàn ăn,
                <br />
                một trải nghiệm chu đáo.
              </h1>
              <div className="df-actions">
                <button onClick={() => navigate('tables')}>
                  <Table2 size={17} />
                  Sơ đồ bàn
                </button>
                <button onClick={() => navigate('payments')}>
                  Yêu cầu khách {badge ? `(${badge})` : ''}
                </button>
                <button onClick={() => navigate('queue')}>Hàng chờ trực tiếp</button>
              </div>
            </section>
          )}
          <OrderBoard
            key={tab}
            branch={branch}
            view="staff"
            initialStatus={tab === 'home' ? 'pending_confirm' : 'all'}
          />
        </>
      );
  else if (role === 'admin' || role === 'manager') {
    if (tab === 'home') content = <AdminDashboard branch={branch} onNavigate={navigate} />;
    else if (tab === 'personnel' && role === 'admin')
      content = <PersonnelPage branches={branches} />;
    else if (tab === 'menu') content = <CatalogAdmin resource="menu-items" branch={branch} />;
    else if (tab === 'reports') content = <RevenueReport branch={branch} />;
    else if (tab === 'tables')
      content = <TablesPanel branch={branch} onOrder={() => navigate('order-menu')} />;
    else if (tab === 'order-menu' && role === 'manager')
      content = <MenuPanel branch={branch} onOrders={() => navigate('orders')} />;
    else if (tab === 'orders')
      content = <OrderBoard branch={branch} view={role === 'admin' ? 'admin' : 'staff'} />;
    else if (tab === 'payments')
      content =
        role === 'manager' ? (
          <ServiceDesk branch={branch} />
        ) : (
          <section className="df-panel">
            <h1>Xác nhận thanh toán</h1>
            <p>
              Nghiệp vụ thu tiền được thực hiện trong workspace Phục vụ đã được cấp. Admin vẫn xem
              được doanh thu và trạng thái qua Tổng quan / Báo cáo.
            </p>
            {user && availableWorkspace(user, 'staff') ? (
              <button onClick={() => auth.switchRole('staff')}>Chuyển sang Phục vụ</button>
            ) : (
              <button onClick={() => navigate('personnel')}>Quản lý quyền nhân sự</button>
            )}
          </section>
        );
    else if (tab === 'availability' && role === 'manager')
      content = <MenuAvailability branch={branch} />;
    else if (tab === 'approvals' && role === 'admin') content = <StaffApprovals />;
    else if (tab === 'categories' && role === 'admin')
      content = <CatalogAdmin resource="categories" branch={branch} />;
    else if (tab === 'branches' && role === 'admin')
      content = <CatalogAdmin resource="branches" branch={branch} />;
    else
      content = (
        <>
          <Heading title="Quản lý nhà hàng" />
          <div className="df-shortcut-grid">
            {[
              ['tables', 'Bàn và QR', Table2],
              ['orders', 'Đơn hàng', ShoppingBag],
              ['payments', 'Thanh toán', CreditCard],
              ...(role === 'admin'
                ? [
                    ['branches', 'Chi nhánh', Home],
                    ['categories', 'Danh mục', Utensils],
                    ['approvals', 'Duyệt nhân sự', Users],
                  ]
                : [['availability', 'Tình trạng món', Utensils]]),
            ].map(([id, label, Icon]) => {
              const Symbol = Icon as typeof Table2;
              return (
                <button
                  className="df-panel"
                  key={id as string}
                  onClick={() => navigate(id as string)}
                >
                  <Symbol />
                  <span>{label as string}</span>
                </button>
              );
            })}
          </div>
          {role === 'admin' && <RestaurantSettings />}
        </>
      );
  }
  return (
    <div className={`df-app df-workspace-${role}`}>
      <NativeLifecycle />
      <header className="df-topbar">
        <a
          href="#"
          aria-label="DineFlow trang chủ"
          onClick={(e) => {
            e.preventDefault();
            navigate('home');
          }}
        >
          <DineFlowLogo size={40} />
          <strong>DineFlow</strong>
        </a>
        <div className="df-header-controls">
          {branches.length > 0 && (
            <label>
              <span className="df-sr-only">Chi nhánh đang chọn</span>
              <select
                value={branches.some((b) => b.id === branch) ? branch : branches[0].id}
                onChange={(e) => {
                  if (
                    table.locator &&
                    role === 'customer' &&
                    e.target.value !== table.locator.branch
                  ) {
                    if (!confirm('Đổi chi nhánh sẽ bỏ bàn và giỏ chưa đặt. Tiếp tục?')) return;
                    table.select(null);
                  }
                  auth.setActiveBranchId(e.target.value);
                }}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {user ? (
            <label>
              <span className="df-sr-only">Chuyển khu làm việc</span>
              <select
                aria-label="Chuyển khu làm việc"
                value={role}
                onChange={(e) => auth.switchRole(e.target.value as UserRole)}
              >
                {canChoose.map((r) => (
                  <option key={r} value={r}>
                    {workspaceNames[r]}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <button onClick={() => auth.openLogin('customer')}>Đăng nhập</button>
          )}
        </div>
      </header>
      {offline && (
        <div className="df-offline" role="status">
          Bạn đang ngoại tuyến. Dữ liệu có thể cũ; thao tác ghi sẽ cần kết nối để xác nhận.
        </div>
      )}
      <div className="df-app-layout">
        <nav className="df-bottom-nav" aria-label={`Điều hướng ${workspaceNames[role]}`}>
          {tabs.map((t) => (
            <button
              key={t.id}
              aria-label={t.label}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => navigate(t.id)}
            >
              <span>
                <t.icon size={22} />
                {t.id === 'payments' && badge > 0 && (
                  <b className="df-nav-badge">{badge > 99 ? '99+' : badge}</b>
                )}
              </span>
              <small>{t.label}</small>
            </button>
          ))}
          {(role === 'admin' || role === 'manager') && (
            <button
              className="df-desktop-extra"
              aria-current={tab === 'management' ? 'page' : undefined}
              onClick={() => navigate('management')}
            >
              <Settings />
              <small>Quản lý thêm</small>
            </button>
          )}
        </nav>
        <main className="df-content" id="main-content">
          <Status error={branchData.error} retry={branchData.refresh} />
          {!auth.api ? (
            <Status error="Chưa cấu hình URL Laravel. Cần VITE_API_URL thật để đọc và ghi dữ liệu." />
          ) : (
            <>
              {(role === 'admin' || role === 'manager') && tab !== 'management' && (
                <button className="df-management-link" onClick={() => navigate('management')}>
                  <Settings size={16} />
                  Quản lý nhà hàng
                </button>
              )}
              <Suspense fallback={<Status loading />}>{content}</Suspense>
            </>
          )}
        </main>
      </div>
      {toast && (
        <div className="df-toast" role="status">
          {toast}
          <button aria-label="Đóng thông báo" onClick={() => setToast('')}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}
