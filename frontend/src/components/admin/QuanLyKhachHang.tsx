import React from 'react';
import { initialCustomers } from '../../data/duLieuKhoiTao';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatDateTime } from '../../utils/dinhDang';
import { Users, Star } from 'lucide-react';

export const QuanLyKhachHang: React.FC = () => {
  const { reviews } = useRestaurant();
  const customers = initialCustomers;

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'Diamond': return '#06b6d4';
      case 'Gold': return '#f59e0b';
      case 'Silver': return '#94a3b8';
      default: return '#b45309';
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Header */}
      <div>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
          Quản Lý Khách Hàng Thân Thiết (CRM) & Đánh Giá
        </h2>
        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          Hồ sơ khách hàng, phân hạng hội viên, tích điểm thưởng và phản hồi chất lượng phục vụ
        </p>
      </div>

      {/* Danh sách Khách hàng thân thiết */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users size={18} color="var(--primary)" />
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>Danh Sách Hội Viên</h3>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-light)', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '14px 18px' }}>Tên khách hàng</th>
                <th style={{ padding: '14px 18px' }}>Số điện thoại</th>
                <th style={{ padding: '14px 18px' }}>Hạng hội viên</th>
                <th style={{ padding: '14px 18px' }}>Điểm thưởng tích lũy</th>
                <th style={{ padding: '14px 18px' }}>Đơn hàng gần nhất</th>
              </tr>
            </thead>
            <tbody>
              {customers.map(c => (
                <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '14px 18px', fontWeight: 800, color: '#0f172a' }}>
                    {c.name}
                  </td>
                  <td style={{ padding: '14px 18px', color: 'var(--text-muted)' }}>
                    {c.phone}
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <span
                      style={{
                        padding: '3px 10px',
                        borderRadius: 'var(--radius-full)',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        background: '#f8fafc',
                        border: `1.5px solid ${getTierColor(c.tier)}`,
                        color: getTierColor(c.tier),
                      }}
                    >
                      {c.tier.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '14px 18px', fontWeight: 800, color: 'var(--primary)' }}>
                    {c.points} điểm
                  </td>
                  <td style={{ padding: '14px 18px', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    Đơn gần nhất: 135.000₫ • Đã thanh toán
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Đánh giá & Nhận xét từ thực khách */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Star size={18} color="#f59e0b" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>
              Đánh Giá & Phản Hồi Từ Khách Hàng ({reviews.length} lượt đánh giá)
            </h3>
          </div>
          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b' }}>
            ⭐ 4.9 / 5.0 (Xuất sắc)
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {reviews.map(r => (
            <div
              key={r.id}
              style={{
                padding: '14px 16px',
                borderRadius: 'var(--radius-md)',
                background: '#f8fafc',
                border: '1px solid var(--border-light)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>{r.customerName}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>({r.tableName})</span>
                </div>
                <div style={{ display: 'flex', color: '#f59e0b' }}>
                  {Array.from({ length: r.overallRating }).map((_, i) => (
                    <Star key={i} size={14} fill="#f59e0b" />
                  ))}
                </div>
              </div>
              <p style={{ fontSize: '0.85rem', color: '#334155', margin: 0, fontStyle: 'italic' }}>
                "{r.comment}"
              </p>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', marginTop: '6px' }}>
                Gửi lúc: {formatDateTime(r.createdAt)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
