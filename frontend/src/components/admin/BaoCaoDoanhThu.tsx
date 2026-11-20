import React from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatVND } from '../../utils/dinhDang';
import {
  DollarSign,
  ShoppingBag,
  Users,
  TrendingUp,
  Clock,
  ArrowUpRight,
  Flame,
  Store,
} from 'lucide-react';

export const BaoCaoDoanhThu: React.FC = () => {
  const { orders } = useRestaurant();

  // Thống kê doanh thu
  const paidOrders = orders.filter(o => o.paymentStatus === 'paid');
  const todayRevenue = paidOrders.reduce((sum, o) => sum + o.total, 8500000); // Kèm doanh số mẫu trong ngày
  const totalOrdersCount = orders.length + 126;
  const totalCustomers = 98;
  const aov = Math.round(todayRevenue / Math.max(1, paidOrders.length + 126));

  // Giờ cao điểm (Peak hours)
  const peakHours = [
    { hour: '07:00 - 09:00', orders: 18, height: '35%' },
    { hour: '11:00 - 13:00 (Trưa)', orders: 54, height: '95%', isPeak: true },
    { hour: '13:00 - 15:00', orders: 22, height: '40%' },
    { hour: '17:00 - 19:00', orders: 42, height: '75%' },
    { hour: '19:00 - 21:00 (Tối)', orders: 60, height: '100%', isPeak: true },
    { hour: '21:00 - 23:00', orders: 16, height: '30%' },
  ];

  // Top món bán chạy
  const topSelling = [
    { name: 'Cơm Gà Xối Mỡ Da Giòn', count: 52, revenue: 2860000, category: 'Món chính' },
    { name: 'Phở Bò Tái Lăn Hà Nội', count: 45, revenue: 2925000, category: 'Món chính' },
    { name: 'Trà Đào Cam Sả Tươi Mát', count: 38, revenue: 1444000, category: 'Đồ uống' },
    { name: 'Bò Thăn Úc Nướng Đá Sốt Tiêu', count: 24, revenue: 4440000, category: 'Đặc sản' },
    { name: 'Combo Ăn Trưa Phố Thị', count: 31, revenue: 3069000, category: 'Combo' },
  ];

  // So sánh các chi nhánh (Section 28)
  const branchComparison = [
    { name: 'Chi nhánh Quận 1 (Trụ sở)', orders: 126, revenue: 8500000, tablesActive: '8/10' },
    { name: 'Chi nhánh Quận 3', orders: 145, revenue: 10200000, tablesActive: '12/15' },
    { name: 'Chi nhánh Bình Thạnh', orders: 98, revenue: 6800000, tablesActive: '7/10' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* 4 Thẻ KPI chính */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="card" style={{ padding: '20px', borderLeft: '4px solid var(--primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>DOANH THU HÔM NAY</span>
            <div style={{ padding: '6px', borderRadius: '8px', background: '#ffedd5', color: 'var(--primary)' }}>
              <DollarSign size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0f172a', margin: '8px 0 4px 0' }}>
            {formatVND(todayRevenue)}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
            <ArrowUpRight size={14} /> +18.4% so với hôm qua
          </div>
        </div>

        <div className="card" style={{ padding: '20px', borderLeft: '4px solid #2563eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>TỔNG ĐƠN HÀNG</span>
            <div style={{ padding: '6px', borderRadius: '8px', background: '#dbeafe', color: '#2563eb' }}>
              <ShoppingBag size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0f172a', margin: '8px 0 4px 0' }}>
            {totalOrdersCount} <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>đơn</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
            <ArrowUpRight size={14} /> Tỷ lệ hoàn thành 98.2%
          </div>
        </div>

        <div className="card" style={{ padding: '20px', borderLeft: '4px solid #16a34a' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>LƯỢT KHÁCH HÀNG</span>
            <div style={{ padding: '6px', borderRadius: '8px', background: '#dcfce7', color: '#16a34a' }}>
              <Users size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0f172a', margin: '8px 0 4px 0' }}>
            {totalCustomers} <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>khách</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            42 khách quét QR gọi tại bàn
          </div>
        </div>

        <div className="card" style={{ padding: '20px', borderLeft: '4px solid #8b5cf6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>TRUNG BÌNH/ĐƠN (AOV)</span>
            <div style={{ padding: '6px', borderRadius: '8px', background: '#ede9fe', color: '#8b5cf6' }}>
              <TrendingUp size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0f172a', margin: '8px 0 4px 0' }}>
            {formatVND(aov)}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
            <ArrowUpRight size={14} /> +8.2% nhờ gợi ý Topping
          </div>
        </div>
      </div>

      {/* Biểu đồ Khung giờ cao điểm & Top món bán chạy */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
        {/* Biểu đồ giờ cao điểm */}
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                Khung Giờ Cao Điểm (Peak Hours)
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Số lượng đơn hàng phân bổ theo thời gian</p>
            </div>
            <Clock size={18} color="var(--primary)" />
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '200px', padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
            {peakHours.map((slot, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', flex: 1 }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: slot.isPeak ? 'var(--primary)' : 'var(--text-muted)' }}>
                  {slot.orders}
                </span>
                <div
                  style={{
                    width: '32px',
                    height: slot.height,
                    background: slot.isPeak ? 'linear-gradient(180deg, #f97316, #ea580c)' : '#cbd5e1',
                    borderRadius: '6px 6px 0 0',
                    transition: 'height 0.4s ease',
                  }}
                />
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'center', maxWidth: '56px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {slot.hour.split(' ')[0]}
                </span>
              </div>
            ))}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px', textAlign: 'center' }}>
            🔥 Hai khung giờ đông khách nhất: <strong>11:30 - 13:00</strong> và <strong>19:00 - 20:30</strong>
          </div>
        </div>

        {/* Bảng Top món bán chạy nhất */}
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                Món Bán Chạy Nhất (Best Sellers)
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Xếp hạng theo số lượng phần ăn phục vụ</p>
            </div>
            <Flame size={18} color="#f59e0b" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {topSelling.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  background: '#f8fafc',
                  border: '1px solid #f1f5f9',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: idx === 0 ? '#fef3c7' : idx === 1 ? '#e2e8f0' : '#ffedd5',
                      color: idx === 0 ? '#b45309' : idx === 1 ? '#475569' : '#c2410c',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: '0.78rem',
                    }}
                  >
                    #{idx + 1}
                  </span>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a' }}>{item.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{item.category}</div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--primary)' }}>
                    {item.count} suất
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {formatVND(item.revenue)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Hiệu suất chuỗi chi nhánh (Section 28) */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
              So Sánh Doanh Thu Theo Chuỗi Chi Nhánh
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Theo dõi hiệu quả kinh doanh đa cơ sở trên một nền tảng hợp nhất
            </p>
          </div>
          <Store size={18} color="var(--primary)" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
          {branchComparison.map((b, idx) => (
            <div
              key={idx}
              style={{
                padding: '16px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-light)',
                background: '#ffffff',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
                {b.name}
              </h4>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '4px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Doanh thu:</span>
                <span style={{ fontWeight: 800, color: 'var(--primary)' }}>{formatVND(b.revenue)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '4px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Số đơn hàng:</span>
                <span style={{ fontWeight: 700 }}>{b.orders} đơn</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Bàn đang có khách:</span>
                <span style={{ fontWeight: 700, color: '#16a34a' }}>{b.tablesActive}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
