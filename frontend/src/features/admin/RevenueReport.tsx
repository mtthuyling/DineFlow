import { useState } from 'react';
import { useResource, type Row } from '../shared/apiHooks';
import { Heading, money, Status } from '../shared/ui';
export function RevenueReport({ branch }: { branch: string }) {
  const [today] = useState(() => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10));
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const result = useResource<{ data: Row }>(
    branch && from && to ? `admin/branches/${encodeURIComponent(branch)}/reports/revenue` : null,
    { query: { from, to } },
  );
  const d = result.data?.data;
  return (
    <>
      <Heading
        title="Báo cáo doanh thu"
        description="Khoảng ngày theo giờ Việt Nam; doanh thu chỉ ghi nhận khi xác nhận thực thu"
      />
      <div className="df-actions">
        <label>
          Từ ngày
          <input
            type="date"
            required
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Đến ngày
          <input
            type="date"
            required
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <button onClick={result.refresh}>Tải báo cáo</button>
      </div>
      <Status loading={result.loading} error={result.error} retry={result.refresh} />
      {d && (
        <>
          <div className="df-metric-grid">
            {[
              ['Doanh thu thuần', money(d.net_revenue)],
              ['Tiền mặt', money(d.cash_revenue)],
              ['Chuyển khoản', money(d.bank_revenue)],
              ['Hoàn tiền', money(d.refunds)],
              ['Đơn đã thanh toán', d.orders_paid],
              ['Tổng đơn tạo trong kỳ', d.order_count],
            ].map(([label, value]) => (
              <div className="df-metric" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <section className="df-panel">
            <h2>Doanh thu theo ngày</h2>
            {d.daily_net?.map((day: Row) => (
              <div className="df-list-row" key={day.date}>
                <span>{day.date}</span>
                <strong>{money(day.net)}</strong>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
