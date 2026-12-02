import { useState } from 'react';
import { RefreshCw, Timer, Check, ChefHat } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAction, useResource, type Page, type Row } from '../shared/apiHooks';
import { Badge, Heading, money, Pagination, Status } from '../shared/ui';

export function OrderBoard({
  branch,
  view = 'staff',
  initialStatus = 'all',
}: {
  branch: string;
  view?: 'staff' | 'kitchen' | 'admin' | 'queue';
  initialStatus?: string;
}) {
  const { currentRole } = useAuth();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState(initialStatus);
  const prefix = `branches/${encodeURIComponent(branch)}`;
  const path =
    view === 'admin'
      ? `admin/${prefix}/orders`
      : view === 'kitchen'
        ? `${prefix}/kitchen/orders`
        : view === 'queue'
          ? `${prefix}/queue`
          : `${prefix}/orders`;
  const result = useResource<Page>(branch ? path : null, {
    query: { page, ...(view === 'staff' || view === 'kitchen' ? { status: filter } : {}) },
    poll: 8000,
    notify: 'Tiến độ đơn hàng vừa được cập nhật.',
  });
  const action = useAction();
  const transition = (order: Row, name: string) =>
    action.run(
      (api) =>
        api.request(`${prefix}/orders/${encodeURIComponent(order.id)}/${name}`, { method: 'POST' }),
      result.refresh,
    );
  return (
    <>
      <Heading
        title={
          view === 'kitchen'
            ? 'Bếp • tiến độ món'
            : view === 'queue'
              ? 'Hàng chờ trực tiếp'
              : 'Đơn hàng'
        }
        description="Trạng thái được đồng bộ từ server"
      >
        <button onClick={result.refresh}>
          <RefreshCw size={16} />
          Tải lại
        </button>
      </Heading>
      {(view === 'staff' || view === 'kitchen') && (
        <label className="df-filter">
          Trạng thái{' '}
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            {(view === 'kitchen'
              ? ['all', 'received', 'preparing', 'ready', 'completed', 'overdue']
              : [
                  'all',
                  'pending_confirm',
                  'received',
                  'preparing',
                  'item_completed',
                  'serving',
                  'served',
                  'paid',
                  'cancelled',
                ]
            ).map((s) => (
              <option key={s} value={s}>
                {
                  (
                    {
                      all: 'Tất cả',
                      received: 'Đã nhận',
                      preparing: 'Đang chế biến',
                      ready: 'Sẵn sàng',
                      completed: 'Đã hoàn thành',
                      overdue: 'Quá hạn',
                      pending_confirm: 'Chờ xác nhận',
                      item_completed: 'Sẵn sàng',
                      serving: 'Đang phục vụ',
                      served: 'Đã phục vụ',
                      paid: 'Đã thanh toán',
                      cancelled: 'Đã hủy',
                    } as Record<string, string>
                  )[s]
                }
              </option>
            ))}
          </select>
        </label>
      )}
      {action.error && (
        <p role="alert" className="df-error">
          {action.error}
        </p>
      )}
      <Status
        loading={result.loading}
        error={result.error}
        empty={result.data?.data.length === 0}
        retry={result.refresh}
      />
      <div className="df-order-grid">
        {result.data?.data.map((order) => (
          <article className="df-panel df-order-ticket" key={order.id}>
            <header>
              <div>
                <span className="df-eyebrow">{order.table_name}</span>
                <h2>#{order.queue?.label ?? order.id.slice(-6)}</h2>
              </div>
              <Badge status={order.status} />
            </header>
            {order.queue?.orders_ahead != null && (
              <p>
                <Timer size={14} /> {order.queue.orders_ahead} đơn phía trước
              </p>
            )}
            {order.queue?.estimated_wait_minutes != null && (
              <p>Ước tính từ dữ liệu bếp: {order.queue.estimated_wait_minutes} phút</p>
            )}
            {view === 'kitchen' && order.wait_minutes != null && (
              <p className={order.wait_minutes >= order.alert_after_minutes ? 'df-note' : ''}>
                Đã chờ {order.wait_minutes} phút
                {order.wait_minutes >= order.alert_after_minutes ? ' • Cần ưu tiên xử lý' : ''}
              </p>
            )}
            <ul className="df-order-lines">
              {order.items?.map((item: Row) => (
                <li key={item.id}>
                  <div>
                    <strong>
                      {item.quantity} × {item.name}
                    </strong>
                    {item.options?.size && <p>Cỡ: {item.options.size.name}</p>}
                    {item.options?.toppings?.length > 0 && (
                      <p>Thêm: {item.options.toppings.map((v: Row) => v.name).join(', ')}</p>
                    )}
                    {item.options?.removed_ingredients?.length > 0 && (
                      <p>
                        Bỏ: {item.options.removed_ingredients.map((v: Row) => v.name).join(', ')}
                      </p>
                    )}
                    {item.options?.note && <p className="df-note">{item.options.note}</p>}
                  </div>
                  <Badge status={item.status} />
                  {view === 'kitchen' &&
                    ['received', 'preparing'].includes(order.status) &&
                    item.status !== 'ready' && (
                      <button
                        disabled={action.busy}
                        onClick={() =>
                          action.run(
                            (api) =>
                              api.request(`${prefix}/kitchen/orders/${order.id}/items/${item.id}`, {
                                method: 'PATCH',
                                body: {
                                  status: item.status === 'preparing' ? 'ready' : 'preparing',
                                },
                              }),
                            result.refresh,
                          )
                        }
                      >
                        {item.status === 'preparing' ? <Check size={16} /> : <ChefHat size={16} />}{' '}
                        {item.status === 'preparing' ? 'Xong món' : 'Bắt đầu'}
                      </button>
                    )}
                </li>
              ))}
            </ul>
            {view !== 'kitchen' && <strong className="df-order-total">{money(order.total)}</strong>}
            <div className="df-actions">
              {view === 'staff' && order.status === 'pending_confirm' && (
                <button
                  className="df-primary"
                  disabled={action.busy}
                  onClick={() => transition(order, 'receive')}
                >
                  Tiếp nhận và gửi bếp
                </button>
              )}
              {view === 'staff' && order.status === 'item_completed' && (
                <button
                  className="df-primary"
                  disabled={action.busy}
                  onClick={() => transition(order, 'dispatch')}
                >
                  Mang ra bàn
                </button>
              )}
              {view === 'staff' && ['item_completed', 'serving'].includes(order.status) && (
                <button
                  className="df-primary"
                  disabled={action.busy}
                  onClick={() => transition(order, 'serve')}
                >
                  Đã phục vụ đủ
                </button>
              )}
              {((view === 'staff' && ['pending_confirm', 'received'].includes(order.status)) ||
                (view === 'admin' &&
                  currentRole === 'admin' &&
                  [
                    'pending_confirm',
                    'received',
                    'preparing',
                    'item_completed',
                    'serving',
                  ].includes(order.status))) && (
                <button
                  disabled={action.busy}
                  onClick={() => {
                    if (confirm('Hủy đơn này?')) void transition(order, 'cancel');
                  }}
                >
                  Hủy đơn
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {result.data && (
        <Pagination page={page} last={result.data.meta.last_page} onChange={setPage} />
      )}
    </>
  );
}
