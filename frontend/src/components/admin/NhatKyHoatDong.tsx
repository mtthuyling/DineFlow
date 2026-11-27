import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatDateTime } from '../../utils/dinhDang';
import { Search, Clock } from 'lucide-react';

export const NhatKyHoatDong: React.FC = () => {
  const { auditLogs } = useRestaurant();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLogs = auditLogs.filter(log => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      log.action.toLowerCase().includes(q) ||
      log.details.toLowerCase().includes(q) ||
      log.userName.toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
            Nhật Ký Hoạt Động Hệ Thống (Audit Logs)
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Ghi vết toàn bộ hành vi tạo đơn, đổi trạng thái, cập nhật giá món, chuyển bàn với mốc thời gian chi tiết
          </p>
        </div>

        <div style={{ position: 'relative', width: '280px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Tìm theo hành động, nhân sự..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="form-input"
            style={{ paddingLeft: '36px', height: '38px', borderRadius: 'var(--radius-full)', fontSize: '0.85rem' }}
          />
        </div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-light)', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '14px 18px' }}>Thời gian</th>
                <th style={{ padding: '14px 18px' }}>Người thực hiện</th>
                <th style={{ padding: '14px 18px' }}>Vai trò</th>
                <th style={{ padding: '14px 18px' }}>Hành động</th>
                <th style={{ padding: '14px 18px' }}>Chi tiết thay đổi</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map(log => (
                <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '14px 18px', color: 'var(--text-muted)', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Clock size={13} />
                      <span>{formatDateTime(log.timestamp)}</span>
                    </div>
                  </td>
                  <td style={{ padding: '14px 18px', fontWeight: 800, color: '#0f172a' }}>
                    {log.userName}
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <span className="badge badge-secondary" style={{ background: '#f1f5f9', color: '#334155', fontSize: '0.72rem' }}>
                      {log.role}
                    </span>
                  </td>
                  <td style={{ padding: '14px 18px', fontWeight: 700, color: 'var(--primary)' }}>
                    {log.action}
                  </td>
                  <td style={{ padding: '14px 18px', color: '#334155', fontSize: '0.82rem' }}>
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
