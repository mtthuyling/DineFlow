import React from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { formatTime } from '../../utils/dinhDang';
import { Bell, Droplets, Utensils, Receipt, CheckCircle, X } from 'lucide-react';
import { StaffCallType } from '../../types';

interface YeuCauGoiPhucVuProps {
  isOpen: boolean;
  onClose: () => void;
}

export const YeuCauGoiPhucVu: React.FC<YeuCauGoiPhucVuProps> = ({ isOpen, onClose }) => {
  const { staffCalls, fulfillStaffCall } = useRestaurant();
  const { activeBranchId } = useAuth();

  if (!isOpen) return null;

  const branchCalls = staffCalls.filter(c => c.branchId === activeBranchId && c.status === 'pending');

  const getCallIcon = (type: StaffCallType) => {
    switch (type) {
      case 'request_water': return <Droplets size={18} color="#0284c7" />;
      case 'request_utensils': return <Utensils size={18} color="#d97706" />;
      case 'request_bill': return <Receipt size={18} color="#16a34a" />;
      default: return <Bell size={18} color="var(--primary)" />;
    }
  };

  const getCallLabel = (type: StaffCallType) => {
    switch (type) {
      case 'request_water': return 'Thêm nước lọc / Đá';
      case 'request_utensils': return 'Thêm chén / Đĩa / Đũa thìa';
      case 'request_bill': return 'Yêu cầu thanh toán hóa đơn';
      default: return 'Khách gọi phục vụ bàn';
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ justifyContent: 'flex-end', padding: 0 }}>
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '420px',
          height: '100vh',
          maxHeight: '100vh',
          borderRadius: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Bell size={20} color="var(--primary)" />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>
              Yêu Cầu Gọi Nhân Viên ({branchCalls.length})
            </h3>
          </div>
          <button onClick={onClose} style={{ padding: '6px' }}><X size={18} /></button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {branchCalls.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
              <CheckCircle size={44} color="#16a34a" style={{ margin: '0 auto 12px auto' }} />
              <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>Hiện không có yêu cầu nào</h4>
              <p style={{ fontSize: '0.82rem' }}>Tất cả các bàn đã được phục vụ chu đáo.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {branchCalls.map(call => (
                <div
                  key={call.id}
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-light)',
                    background: '#ffffff',
                    boxShadow: 'var(--shadow-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--primary)' }}>
                      {call.tableName}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {formatTime(call.createdAt)}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                    {getCallIcon(call.type)}
                    <span>{getCallLabel(call.type)}</span>
                  </div>

                  {call.note && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', background: '#f8fafc', padding: '6px 8px', borderRadius: '4px' }}>
                      Ghi chú: "{call.note}"
                    </div>
                  )}

                  <button
                    onClick={() => fulfillStaffCall(call.id)}
                    className="btn btn-primary btn-sm"
                    style={{ marginTop: '4px', borderRadius: 'var(--radius-sm)' }}
                  >
                    <CheckCircle size={14} /> Đã tiếp nhận & Xử lý xong
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
