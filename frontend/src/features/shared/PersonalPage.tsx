import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { availableWorkspace } from '../../lib/apiProfile';
import type { UserRole } from '../../types';
import { OrderDetail } from '../customer/CustomerOrders';
import { useAction, useResource, type Page, type Row } from './apiHooks';
import { Badge, dateTime, Heading, money, Pagination, Status } from './ui';
export const workspaceNames: Record<UserRole, string> = {
  customer: 'Khách hàng',
  staff: 'Phục vụ',
  kitchen: 'Bếp',
  admin: 'Admin',
  manager: 'Quản lý',
};
export function PersonalPage({ branches }: { branches: Row[] }) {
  const auth = useAuth();
  const user = auth.currentUser;
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<string | null>(null);
  const action = useAction();
  const history = useResource<Page>(user ? 'customer/orders' : null, {
    identityOnly: true,
    query: { page },
  });
  const registrations = useResource<{ data: Row[] }>(user ? 'auth/registration' : null, {
    identityOnly: true,
  });
  const [role, setRole] = useState('staff');
  const [branch, setBranch] = useState(branches[0]?.id ?? '');
  return (
    <>
      <Heading
        title="Cá nhân"
        description={
          user
            ? `${user.name} • ${user.email}`
            : 'Xem thực đơn không cần tài khoản; đăng nhập để vào bàn và đặt món'
        }
      />
      {action.error && (
        <p role="alert" className="df-error">
          {action.error}
        </p>
      )}
      {!user ? (
        <section className="df-panel">
          <button className="df-primary" onClick={() => auth.openLogin('customer')}>
            Đăng nhập / đăng ký
          </button>
          <button onClick={() => auth.openLogin('restaurant')}>Đăng nhập bên quán</button>
        </section>
      ) : (
        <>
          <section className="df-panel">
            <h2>Không gian làm việc</h2>
            <p>
              Đang sử dụng: <strong>{workspaceNames[auth.currentRole]}</strong>
            </p>
            <div className="df-workspace-grid">
              {(['customer', ...(user.roles ?? []).filter((r) => r !== 'customer')] as UserRole[])
                .filter((r) => availableWorkspace(user, r))
                .map((r) => (
                  <button
                    key={r}
                    aria-pressed={auth.currentRole === r}
                    onClick={() => auth.switchRole(r)}
                  >
                    {workspaceNames[r]}
                  </button>
                ))}
            </div>
            <button
              disabled={action.busy}
              onClick={() => action.run(async () => auth.refreshProfile())}
            >
              Kiểm tra quyền mới
            </button>
          </section>
          <section className="df-panel">
            <h2>Thông báo</h2>
            <p>Tiến độ đơn và quyền được cập nhật tự động khi ứng dụng đang mở.</p>
            <button
              disabled={action.busy}
              onClick={() =>
                action.run(async (api) => {
                  await (await import('../../lib/push')).enablePush(api);
                })
              }
            >
              Bật thông báo thiết bị
            </button>
            <button
              disabled={action.busy}
              onClick={() =>
                action.run(async (api) => {
                  await (await import('../../lib/push')).disablePush(api);
                })
              }
            >
              Tắt thông báo
            </button>
          </section>
          <section className="df-panel">
            <h2>Quyền được cấp</h2>
            <p>
              Đang hiệu lực:{' '}
              {(user.roles ?? [])
                .filter((r) => r !== 'customer')
                .map((r) => workspaceNames[r])
                .join(', ') || 'Chưa có vai trò nội bộ'}
            </p>
            {user.assignments?.map((assignment, index) => (
              <div className="df-list-row" key={index}>
                <strong>{workspaceNames[assignment.role]}</strong>
                <div>
                  {assignment.branch_ids.length > 0 && (
                    <p>
                      Chi nhánh:{' '}
                      {assignment.branch_ids
                        .map((id) => branches.find((b) => b.id === id)?.name ?? id)
                        .join(', ')}
                    </p>
                  )}
                  <p>
                    {assignment.starts_at ? `Từ ${dateTime(assignment.starts_at)}` : 'Bắt đầu ngay'}{' '}
                    • {assignment.expires_at ? `đến ${dateTime(assignment.expires_at)}` : 'lâu dài'}
                  </p>
                </div>
              </div>
            ))}
          </section>
          <section className="df-panel">
            <h2>Lịch sử đơn của tôi</h2>
            <Status
              loading={history.loading}
              error={history.error}
              empty={history.data?.data.length === 0}
              retry={history.refresh}
            />
            {history.data?.data.map((order) => (
              <button className="df-history-row" key={order.id} onClick={() => setDetail(order.id)}>
                <div>
                  <strong>{order.table_name}</strong>
                  <p>{dateTime(order.created_at)}</p>
                </div>
                <Badge status={order.status} />
                <strong>{money(order.total)}</strong>
              </button>
            ))}
            {history.data && (
              <Pagination page={page} last={history.data.meta.last_page} onChange={setPage} />
            )}
          </section>
          <section className="df-panel">
            <h2>Đăng ký công việc</h2>
            <p>Yêu cầu Phục vụ/Bếp phải được Admin duyệt. Không tự đăng ký quyền Admin.</p>
            <form
              className="df-form"
              onSubmit={(e) => {
                e.preventDefault();
                void action.run(
                  (api) =>
                    api.request('auth/register', {
                      method: 'POST',
                      identityOnly: true,
                      body: { requested_role: role, branch_id: branch },
                    }),
                  registrations.refresh,
                );
              }}
            >
              <label>
                Vai trò
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="staff">Phục vụ</option>
                  <option value="kitchen">Bếp</option>
                </select>
              </label>
              <label>
                Chi nhánh
                <select required value={branch} onChange={(e) => setBranch(e.target.value)}>
                  <option value="">Chọn chi nhánh</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <button disabled={action.busy || !branch}>Gửi đăng ký</button>
            </form>
            <Status
              loading={registrations.loading}
              error={registrations.error}
              retry={registrations.refresh}
            />
            {registrations.data?.data.map((row) => (
              <p key={row.id}>
                {workspaceNames[row.requested_role as UserRole]} • <Badge status={row.status} />
              </p>
            ))}
          </section>
          <section className="df-panel">
            <div className="df-actions">
              <button onClick={() => action.run(async () => auth.linkGoogleAccount())}>
                Liên kết tài khoản Google
              </button>
              <button
                className="df-danger"
                disabled={action.busy}
                onClick={() => {
                  if (confirm('Đăng xuất tài khoản này?'))
                    void action.run(async () => auth.logout());
                }}
              >
                Đăng xuất
              </button>
            </div>
          </section>
        </>
      )}
      {detail && <OrderDetail id={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
