import {
  BarChart3,
  ShoppingBag,
  Utensils,
  Users,
  CreditCard,
  Table2,
  Settings,
  RefreshCw,
} from 'lucide-react';
import { useResource, type Row } from '../shared/apiHooks';
import { Badge, Heading, money, Status, dateTime } from '../shared/ui';

export function AdminDashboard({
  branch,
  onNavigate,
}: {
  branch: string;
  onNavigate: (tab: string) => void;
}) {
  const result = useResource<{ data: Row }>(
    branch ? `admin/branches/${encodeURIComponent(branch)}/dashboard` : null,
    { poll: 15000 },
  );
  const d = result.data?.data;
  const cards = d
    ? [
        {
          title: 'Doanh thu hôm nay',
          value: money(d.net_revenue),
          icon: BarChart3,
          tab: 'reports',
        },
        { title: 'Đơn trong ngày', value: d.order_count, icon: ShoppingBag, tab: 'orders' },
        { title: 'Bàn đang phục vụ', value: d.tables_serving, icon: Utensils, tab: 'tables' },
        { title: 'Bàn còn trống', value: d.tables_available, icon: Table2, tab: 'tables' },
        { title: 'Đơn chờ xác nhận', value: d.pending_orders, icon: ShoppingBag, tab: 'orders' },
        { title: 'Đang chế biến', value: d.preparing_orders, icon: Utensils, tab: 'orders' },
        { title: 'Món đã sẵn sàng', value: d.ready_orders, icon: Utensils, tab: 'orders' },
        { title: 'Nhân sự hoạt động', value: d.active_staff, icon: Users, tab: 'personnel' },
      ]
    : [];
  return (
    <>
      <Heading
        title="Tổng quan nhà hàng"
        description="Số liệu từ Laravel • ngày kinh doanh theo giờ Việt Nam"
      >
        <button onClick={result.refresh}>
          <RefreshCw size={16} />
          Tải lại
        </button>
      </Heading>
      <Status loading={result.loading} error={result.error} retry={result.refresh} />
      {d && (
        <>
          <section className="df-metric-grid">
            {cards.map((c) => (
              <button className="df-metric" key={c.title} onClick={() => onNavigate(c.tab)}>
                <c.icon />
                <span>{c.title}</span>
                <strong>{c.value}</strong>
              </button>
            ))}
          </section>
          <div className="df-two-columns">
            <section className="df-panel">
              <h2>Doanh thu 7 ngày</h2>
              <div className="df-chart" aria-label="Doanh thu thuần theo ngày">
                {(d.daily_net ?? []).map((day: Row) => (
                  <div key={day.date}>
                    <small>{money(day.net)}</small>
                    <span
                      style={{
                        height: `${Math.max(2, (Math.abs(day.net) / Math.max(1, ...d.daily_net.map((v: Row) => Math.abs(v.net)))) * 130)}px`,
                        background: day.net < 0 ? '#a53b40' : undefined,
                      }}
                    />
                    <small>{day.date.slice(5)}</small>
                  </div>
                ))}
              </div>
            </section>
            <section className="df-panel">
              <h2>Món được gọi nhiều</h2>
              <Status empty={!d.top_items?.length} />
              {d.top_items?.map((item: Row, index: number) => (
                <div className="df-list-row" key={`${item.name}-${index}`}>
                  <span>{item.name}</span>
                  <strong>{item.quantity} phần</strong>
                </div>
              ))}
            </section>
          </div>
          <section className="df-panel">
            <h2>Thanh toán hôm nay</h2>
            <div className="df-payment-summary">
              <p>
                Tiền mặt <strong>{money(d.cash_revenue)}</strong>
              </p>
              <p>
                Chuyển khoản <strong>{money(d.bank_revenue)}</strong>
              </p>
              <p>
                Hoàn tiền <strong>{money(d.refunds)}</strong>
              </p>
              <p>
                Yêu cầu đang chờ <strong>{d.pending_invoices}</strong>
              </p>
            </div>
            <div className="df-actions">
              <button onClick={() => onNavigate('payments')}>
                <CreditCard size={18} />
                Yêu cầu thanh toán
              </button>
              <button onClick={() => onNavigate('management')}>
                <Settings size={18} />
                Quản lý nhà hàng
              </button>
            </div>
          </section>
          <section className="df-panel">
            <h2>Đơn gần đây</h2>
            <Status empty={!d.recent_orders?.length} />
            {d.recent_orders?.map((order: Row) => (
              <div className="df-list-row" key={order.id}>
                <div>
                  <strong>{order.table_name}</strong>
                  <p>{dateTime(order.created_at)}</p>
                </div>
                <Badge status={order.status} />
                <strong>{money(order.total)}</strong>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
