import React, { useState, useMemo } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatVND } from '../../utils/dinhDang';
import type { AdminTabKey } from './GiaoDienQuanTri';
import {
  DollarSign,
  ShoppingBag,
  TrendingUp,
  AlertTriangle,
  RefreshCw,
  FileBarChart2,
  Coffee,
  ArrowRight,
  Store,
  RotateCcw,
} from 'lucide-react';

interface BaoCaoDoanhThuProps {
  onNavigateTab?: (tab: AdminTabKey) => void;
}

export const BaoCaoDoanhThu: React.FC<BaoCaoDoanhThuProps> = ({ onNavigateTab }) => {
  const { orders, branches, tables, syncNow, resetRealtimeData } = useRestaurant();
  const [refreshTick, setRefreshTick] = useState(0);

  // Tính toán 100% chỉ số REALTIME thực tế từ các đơn hàng hiện có (không cộng số liệu giả lập cũ)
  const paidOrders = useMemo(
    () => orders.filter(o => o.paymentStatus === 'paid' || o.status === 'paid'),
    [orders]
  );
  const activeOrders = useMemo(
    () => orders.filter(o => o.status !== 'paid' && o.status !== 'cancelled'),
    [orders]
  );
  // Loại trừ các đơn đóng do Gộp bàn (cancelType === 'merged_table') — không tính là hủy đơn/thiệt hại
  const cancelledOrders = useMemo(
    () => orders.filter(o => o.status === 'cancelled' && o.cancelType !== 'merged_table'),
    [orders]
  );

  const actualRevenue = paidOrders.reduce((sum, o) => sum + o.total, 0);
  const totalDiscount = orders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (o.discountAmount || 0), 0);
  const completedCount = paidOrders.length;
  const activeServingCount = activeOrders.length;
  const aov = completedCount > 0 ? Math.round(actualRevenue / completedCount) : 0;
  // Chỉ tính thiệt hại (lỗ) cho các món ĐÃ HOÀN THÀNH (ready/served) mà bị hủy; món chưa hoàn thành = 0₫ lỗ
  const cancelledLossOrders = useMemo(
    () =>
      cancelledOrders.filter(o => {
        const loss =
          typeof o.lossAmount === 'number'
            ? o.lossAmount
            : o.items
                .filter(i => i.status === 'ready' || i.status === 'served')
                .reduce((s, i) => s + i.price * i.quantity, 0);
        return loss > 0;
      }),
    [cancelledOrders]
  );
  const cancelledCount = cancelledLossOrders.length;
  const cancelledDamage = cancelledOrders.reduce((sum, o) => {
    const loss =
      typeof o.lossAmount === 'number'
        ? o.lossAmount
        : o.items
            .filter(i => i.status === 'ready' || i.status === 'served')
            .reduce((s, i) => s + i.price * i.quantity, 0);
    return sum + loss;
  }, 0);

  // Xu hướng doanh thu thực tế 6 ngày gần nhất (tính từ paidOrders)
  const dailyTrend = useMemo(() => {
    const days: { key: string; date: string; value: number; label: string }[] = [];
    const today = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const labelDate = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const rev = paidOrders
        .filter(o => {
          const od = new Date(o.completedAt || o.updatedAt || o.createdAt);
          const ok = `${od.getFullYear()}-${String(od.getMonth() + 1).padStart(2, '0')}-${String(od.getDate()).padStart(2, '0')}`;
          return ok === key;
        })
        .reduce((sum, o) => sum + o.total, 0);
      days.push({
        key,
        date: labelDate,
        value: rev,
        label: rev >= 1000 ? `${Math.round(rev / 1000)}k` : `${rev}đ`,
      });
    }
    return days;
  }, [paidOrders]);

  const maxTrendValue = Math.max(...dailyTrend.map(d => d.value), 100000);

  // Top 5 Món bán chạy tính trực tiếp từ tất cả đơn hàng hợp lệ (không bị hủy)
  const topSelling = useMemo(() => {
    const map = new Map<string, { name: string; count: number; revenue: number }>();
    orders
      .filter(o => o.status !== 'cancelled')
      .forEach(order => {
        order.items.forEach(item => {
          const existing = map.get(item.name);
          if (existing) {
            existing.count += item.quantity;
            existing.revenue += item.price * item.quantity;
          } else {
            map.set(item.name, {
              name: item.name,
              count: item.quantity,
              revenue: item.price * item.quantity,
            });
          }
        });
      });
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count || b.revenue - a.revenue)
      .slice(0, 5);
  }, [orders]);

  // So sánh doanh thu thực tế giữa các chi nhánh
  const branchComparison = useMemo(() => {
    return branches.map(b => {
      const branchPaid = paidOrders.filter(o => o.branchId === b.id);
      const branchTables = tables.filter(t => t.branchId === b.id);
      const activeTablesCount = branchTables.filter(t => t.status !== 'available' && t.status !== 'maintenance').length;
      const liveRev = branchPaid.reduce((s, o) => s + o.total, 0);
      return {
        id: b.id,
        name: b.name,
        ordersCount: branchPaid.length,
        revenue: liveRev,
        tablesActive: `${activeTablesCount}/${branchTables.length}`,
      };
    });
  }, [branches, paidOrders, tables]);

  const handleResetAll = () => {
    if (window.confirm('Bạn có chắc muốn reset toàn bộ đơn hàng, doanh thu và trạng thái bàn về 0 để bắt đầu dữ liệu mới từ bây giờ không?')) {
      resetRealtimeData();
      setRefreshTick(t => t + 1);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }} data-tick={refreshTick}>
      {/* Header: TỔNG QUAN HỆ THỐNG MVP + Dashboard Chỉ Số Kinh Doanh + Nút hành động */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.72rem',
              fontWeight: 800,
              color: '#DB9558',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginBottom: '4px',
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: '#DB9558',
                display: 'inline-block',
              }}
            />
            <span>TỔNG QUAN HỆ THỐNG REALTIME</span>
          </div>
          <h1
            style={{
              fontSize: '1.7rem',
              fontWeight: 900,
              color: '#533416',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Dashboard Chỉ Số Kinh Doanh
          </h1>
          <p style={{ fontSize: '0.84rem', color: '#7b5b3c', margin: '4px 0 0 0' }}>
            Dữ liệu doanh thu thực tế, hiệu quả chi nhánh và top sản phẩm cập nhật trực tiếp từ các đơn hàng mới
          </p>
        </div>

        {/* Các nút hành động góc phải */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              syncNow();
              setRefreshTick(t => t + 1);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '999px',
              background: '#ffffff',
              border: '1px solid #A8BBA3',
              color: '#533416',
              fontSize: '0.78rem',
              fontWeight: 700,
              boxShadow: '0 2px 6px rgba(83, 52, 22, 0.04)',
            }}
          >
            <RefreshCw size={13} />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            onClick={handleResetAll}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '999px',
              background: '#FCF9EA',
              border: '1px solid #A8BBA3',
              color: '#DB9558',
              fontSize: '0.78rem',
              fontWeight: 700,
            }}
            title="Xóa sạch đơn hàng & doanh thu cũ để bắt đầu mới từ 0"
          >
            <RotateCcw size={13} />
            <span>Reset dữ liệu</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab?.('orders')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 16px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)',
              color: '#ffffff',
              fontSize: '0.78rem',
              fontWeight: 700,
              boxShadow: '0 4px 12px rgba(219, 149, 88, 0.25)',
            }}
          >
            <FileBarChart2 size={14} />
            <span>Báo cáo chi tiết</span>
          </button>
        </div>
      </div>

      {/* 4 Thẻ KPI bo tròn — 100% số liệu thực tế */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
        }}
      >
        {/* KPI 1: DOANH THU THỰC */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #A8BBA3',
            padding: '20px 22px',
            boxShadow: '0 4px 16px rgba(219, 149, 88, 0.05)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#7b5b3c', letterSpacing: '0.03em' }}>
              DOANH THU THỰC
            </span>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: '#FCF9EA',
                color: '#DB9558',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <DollarSign size={17} />
            </div>
          </div>
          <div style={{ fontFamily: 'var(--font-sans)', fontSize: '1.65rem', fontWeight: 900, color: '#533416', margin: '10px 0 8px 0' }}>
            {formatVND(actualRevenue)}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#7b5b3c' }}>
            Chiết khấu ưu đãi: <strong style={{ color: '#DB9558' }}>-{formatVND(totalDiscount)}</strong>
          </div>
        </div>

        {/* KPI 2: ĐƠN HOÀN TẤT */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #A8BBA3',
            padding: '20px 22px',
            boxShadow: '0 4px 16px rgba(219, 149, 88, 0.05)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#7b5b3c', letterSpacing: '0.03em' }}>
              ĐƠN HOÀN TẤT
            </span>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: '#97A87A',
                color: '#164e63',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingBag size={17} />
            </div>
          </div>
          <div style={{ fontFamily: 'var(--font-sans)', fontSize: '1.65rem', fontWeight: 900, color: '#533416', margin: '10px 0 8px 0' }}>
            {completedCount} <span style={{ fontSize: '0.92rem', fontWeight: 700, color: '#7b5b3c' }}>đơn</span>
          </div>
          <div style={{ fontSize: '0.76rem', color: '#7b5b3c' }}>
            Đang phục vụ: <strong style={{ color: '#DB9558' }}>{activeServingCount} đơn</strong>
          </div>
        </div>

        {/* KPI 3: GIÁ TRỊ TB / ĐƠN (AOV) */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #A8BBA3',
            padding: '20px 22px',
            boxShadow: '0 4px 16px rgba(219, 149, 88, 0.05)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#7b5b3c', letterSpacing: '0.03em' }}>
              GIÁ TRỊ TB / ĐƠN (AOV)
            </span>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: '#fff3e6',
                border: '1px solid #FCF9EA',
                color: '#A8BBA3',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <TrendingUp size={17} />
            </div>
          </div>
          <div style={{ fontFamily: 'var(--font-sans)', fontSize: '1.65rem', fontWeight: 900, color: '#533416', margin: '10px 0 8px 0' }}>
            {formatVND(aov)}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#7b5b3c' }}>
            Tính trên toàn bộ đơn đã thanh toán
          </div>
        </div>

        {/* KPI 4: ĐƠN HỦY */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #A8BBA3',
            padding: '20px 22px',
            boxShadow: '0 4px 16px rgba(219, 149, 88, 0.05)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#7b5b3c', letterSpacing: '0.03em' }}>
              ĐƠN HỦY
            </span>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: '#fee2e2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AlertTriangle size={17} />
            </div>
          </div>
          <div style={{ fontFamily: 'var(--font-sans)', fontSize: '1.65rem', fontWeight: 900, color: '#533416', margin: '10px 0 8px 0' }}>
            {cancelledCount} <span style={{ fontSize: '0.92rem', fontWeight: 700, color: '#7b5b3c' }}>đơn</span>
          </div>
          <div style={{ fontSize: '0.76rem', color: '#dc2626', fontWeight: 700 }}>
            Thiệt hại: {formatVND(cancelledDamage)}
          </div>
        </div>
      </div>

      {/* Khu vực giữa: Trái (Xu Hướng Doanh Thu Theo Ngày) - Phải (Top Món Bán Chạy) */}
      <div className="df-admin-dashboard-grid">
        {/* Card Trái: Xu Hướng Doanh Thu Theo Ngày */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '22px',
            border: '1px solid #A8BBA3',
            padding: '24px',
            boxShadow: '0 4px 16px rgba(219, 149, 88, 0.05)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
            <div>
              <h3 style={{ fontSize: '1.08rem', fontWeight: 800, color: '#533416', margin: 0 }}>
                Xu Hướng Doanh Thu Theo Ngày
              </h3>
              <p style={{ fontSize: '0.78rem', color: '#7b5b3c', margin: '3px 0 0 0' }}>
                Doanh thu thực nhận sau khi trừ khuyến mãi (tự động cập nhật khi thanh toán đơn mới)
              </p>
            </div>
            <span
              style={{
                background: '#FCF9EA',
                border: '1px solid #A8BBA3',
                borderRadius: '999px',
                padding: '4px 12px',
                fontSize: '0.72rem',
                fontWeight: 800,
                color: '#7b5b3c',
              }}
            >
              VNĐ
            </span>
          </div>

          <div
            style={{
              height: '240px',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-around',
              gap: '14px',
              padding: '24px 12px 10px',
              borderBottom: '1px dashed #A8BBA3',
              position: 'relative',
            }}
          >
            {dailyTrend.map((d, idx) => {
              const heightPct = d.value > 0 ? Math.max(16, Math.round((d.value / maxTrendValue) * 100)) : 4;
              const isToday = idx === dailyTrend.length - 1;
              return (
                <div
                  key={d.key}
                  style={{
                    flex: 1,
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      color: isToday && d.value > 0 ? '#DB9558' : '#8c6d4e',
                      background: isToday && d.value > 0 ? '#FCF9EA' : 'transparent',
                      padding: isToday && d.value > 0 ? '2px 7px' : '0',
                      borderRadius: '999px',
                    }}
                  >
                    {d.label}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '42px',
                      height: `${heightPct}%`,
                      borderRadius: '10px 10px 4px 4px',
                      background:
                        d.value === 0
                          ? '#F4E8C4'
                          : isToday
                          ? 'linear-gradient(180deg, #DB9558 0%, #A8BBA3 100%)'
                          : 'linear-gradient(180deg, #FCF9EA 0%, rgba(244, 215, 147, 0.35) 100%)',
                      border: d.value === 0 ? '1px solid #A8BBA3' : isToday ? '1px solid #DB9558' : '1px solid #A8BBA3',
                      transition: 'height 0.35s ease',
                    }}
                  />
                </div>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-around',
              paddingTop: '10px',
              fontSize: '0.74rem',
              fontWeight: 700,
              color: '#7b5b3c',
            }}
          >
            {dailyTrend.map((d, idx) => (
              <span
                key={d.key}
                style={{
                  color: idx === dailyTrend.length - 1 ? '#DB9558' : '#7b5b3c',
                  fontWeight: idx === dailyTrend.length - 1 ? 800 : 600,
                }}
              >
                {d.date}
              </span>
            ))}
          </div>
        </div>

        {/* Card Phải: Top Món Bán Chạy (tính từ đơn hàng thực tế) */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '22px',
            border: '1px solid #A8BBA3',
            padding: '24px',
            boxShadow: '0 4px 16px rgba(219, 149, 88, 0.05)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '18px',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <h3 style={{ fontSize: '1.08rem', fontWeight: 800, color: '#533416', margin: 0 }}>
                Top Món Bán Chạy
              </h3>
              <Coffee size={18} color="#7b5b3c" />
            </div>

            {topSelling.length === 0 ? (
              <div
                style={{
                  padding: '36px 16px',
                  textAlign: 'center',
                  borderRadius: '16px',
                  background: '#FCF9EA',
                  border: '1px dashed #A8BBA3',
                  color: '#7b5b3c',
                  fontSize: '0.82rem',
                  lineHeight: 1.5,
                }}
              >
                Chưa có món nào được đặt kể từ lúc reset.<br />
                Khi khách đặt đơn mới, bảng xếp hạng sẽ tự động cập nhật realtime!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {topSelling.map((item, idx) => (
                  <div
                    key={item.name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <span
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '50%',
                          background: idx === 0 ? '#FCF9EA' : '#FCF9EA',
                          border: '1px solid #A8BBA3',
                          color: '#DB9558',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          fontSize: '0.73rem',
                          flexShrink: 0,
                        }}
                      >
                        {idx + 1}
                      </span>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: '0.86rem',
                          color: '#533416',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {item.name}
                      </span>
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: '0.84rem', color: '#533416' }}>
                        {item.count} <span style={{ fontWeight: 600, fontSize: '0.75rem', color: '#7b5b3c' }}>phần</span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#7b5b3c' }}>
                        {formatVND(item.revenue)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab?.('menu')}
            style={{
              width: '100%',
              padding: '11px 16px',
              borderRadius: '999px',
              background: '#FCF9EA',
              border: '1px solid #A8BBA3',
              color: '#533416',
              fontSize: '0.8rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              transition: 'all 0.18s ease',
            }}
          >
            <span>Quản lý thực đơn & công thức</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Khu vực dưới: So Sánh Doanh Thu Giữa Các Chi Nhánh (100% thực tế) */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '22px',
          border: '1px solid #A8BBA3',
          padding: '24px',
          boxShadow: '0 4px 16px rgba(219, 149, 88, 0.05)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <h3 style={{ fontSize: '1.08rem', fontWeight: 800, color: '#533416', margin: 0 }}>
              So Sánh Doanh Thu Giữa Các Chi Nhánh
            </h3>
            <p style={{ fontSize: '0.78rem', color: '#7b5b3c', margin: '3px 0 0 0' }}>
              Theo dõi hiệu quả kinh doanh thực tế đa cơ sở theo thời gian thực
            </p>
          </div>
          <Store size={18} color="#DB9558" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '14px' }}>
          {branchComparison.map(b => (
            <div
              key={b.id}
              style={{
                padding: '16px 18px',
                borderRadius: '16px',
                border: '1px solid #A8BBA3',
                background: '#FCF9EA',
              }}
            >
              <h4 style={{ fontSize: '0.94rem', fontWeight: 800, color: '#533416', marginBottom: '10px' }}>
                {b.name}
              </h4>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', marginBottom: '5px' }}>
                <span style={{ color: '#7b5b3c' }}>Doanh thu:</span>
                <span style={{ fontWeight: 800, color: '#DB9558' }}>{formatVND(b.revenue)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', marginBottom: '5px' }}>
                <span style={{ color: '#7b5b3c' }}>Số đơn hoàn tất:</span>
                <span style={{ fontWeight: 700, color: '#533416' }}>{b.ordersCount} đơn</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem' }}>
                <span style={{ color: '#7b5b3c' }}>Bàn đang phục vụ:</span>
                <span style={{ fontWeight: 800, color: '#164e63' }}>{b.tablesActive}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
