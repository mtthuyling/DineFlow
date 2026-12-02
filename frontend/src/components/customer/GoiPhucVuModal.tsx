import React, { useState } from 'react';
import { StaffCallType } from '../../types';
import { X, Bell, Droplets, Utensils, Receipt, HelpCircle, CheckCircle, Printer } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { printOrderReceipt } from '../../utils/inHoaDon';

interface GoiPhucVuModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchId: string;
  tableId: string;
  tableName: string;
}

export const GoiPhucVuModal: React.FC<GoiPhucVuModalProps> = ({
  isOpen,
  onClose,
  branchId,
  tableId,
  tableName,
}) => {
  const { callStaff, orders, tables, branches } = useRestaurant();
  const [selectedType, setSelectedType] = useState<StaffCallType>('call_waiter');
  const [customNote, setCustomNote] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [printedReceipt, setPrintedReceipt] = useState(false);

  if (!isOpen) return null;

  const currentBranch = branches.find(b => b.id === branchId) || branches[0];
  const currentTable = tables.find(t => t.id === tableId);
  const activeTableOrder = orders.find(
    o =>
      o.branchId === branchId &&
      o.status !== 'paid' &&
      o.status !== 'cancelled' &&
      ((currentTable?.currentOrderId && o.id === currentTable.currentOrderId) ||
        o.tableId === tableId ||
        Boolean(o.mergedTableIds?.includes(tableId)))
  );

  const options: { type: StaffCallType; label: string; icon: React.ReactNode; desc: string }[] = [
    { type: 'call_waiter', label: 'Gọi phục vụ bàn', icon: <Bell size={20} />, desc: 'Nhân viên sẽ đến bàn ngay' },
    { type: 'request_water', label: 'Thêm nước lọc / Đá', icon: <Droplets size={20} />, desc: 'Châm thêm nước hoặc đá lạnh' },
    { type: 'request_utensils', label: 'Thêm chén / Đĩa / Đũa thìa', icon: <Utensils size={20} />, desc: 'Bổ sung dụng cụ ăn uống' },
    { type: 'request_bill', label: 'Yêu cầu thanh toán', icon: <Receipt size={20} />, desc: 'Tự động in hóa đơn & mang tới bàn' },
    { type: 'other', label: 'Yêu cầu hỗ trợ khác', icon: <HelpCircle size={20} />, desc: 'Ghi chú chi tiết bên dưới' },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    callStaff(branchId, tableId, selectedType, customNote);
    let didPrint = false;
    if (selectedType === 'request_bill' && activeTableOrder) {
      didPrint = printOrderReceipt(activeTableOrder, {
        branch: currentBranch,
        receiptType: 'provisional',
      });
    }
    setPrintedReceipt(didPrint);
    setIsSubmitted(true);
    setTimeout(() => {
      setIsSubmitted(false);
      setPrintedReceipt(false);
      setCustomNote('');
      onClose();
    }, 2600);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '480px' }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: '#FCF9EA',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Bell size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>Gọi Nhân Viên Hỗ Trợ</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                Yêu cầu từ: <strong style={{ color: 'var(--primary)' }}>{tableName}</strong>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng cửa sổ gọi nhân viên" style={{ padding: '8px' }}>
            <X size={18} />
          </button>
        </div>

        {isSubmitted ? (
          <div style={{ padding: '40px 20px', textAlign: 'center' }}>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                background: '#dcfce7',
                color: '#16a34a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto',
              }}
            >
              <CheckCircle size={36} />
            </div>
            <h4 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#166534', marginBottom: '6px' }}>
              Đã gửi yêu cầu thành công!
            </h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Nhân viên phục vụ của DineFlow đang di chuyển tới <strong>{tableName}</strong>.
            </p>
            {printedReceipt && activeTableOrder && (
              <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '0.8rem', color: '#556b38', fontWeight: 700 }}>
                  🖨️ Đã tự động gửi lệnh in phiếu tạm tính cho {activeTableOrder.tableName}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    printOrderReceipt(activeTableOrder, {
                      branch: currentBranch,
                      receiptType: 'provisional',
                    })
                  }
                  style={{ borderRadius: '999px' }}
                >
                  <Printer size={14} />
                  <span>In lại phiếu tạm tính</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="modal-body" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                {options.map((opt) => {
                  const isSelected = selectedType === opt.type;
                  return (
                    <div
                      key={opt.type}
                      onClick={() => setSelectedType(opt.type)}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                        background: isSelected ? '#FCF9EA' : '#ffffff',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ color: isSelected ? 'var(--primary)' : 'var(--text-muted)' }}>
                        {opt.icon}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '0.9rem', fontWeight: isSelected ? 700 : 600, color: '#0f172a' }}>
                          {opt.label}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {opt.desc}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, display: 'block', marginBottom: '6px' }}>
                  Ghi chú thêm (nếu có):
                </label>
                <textarea
                  rows={2}
                  maxLength={200}
                  aria-label="Ghi chú thêm cho nhân viên phục vụ"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value.slice(0, 200))}
                  placeholder="Ví dụ: Xin thêm 2 đôi đũa và 1 ly trà đá..."
                  className="form-textarea"
                  style={{ fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" onClick={onClose} className="btn btn-secondary">
                Hủy
              </button>
              <button type="submit" className="btn btn-primary" style={{ padding: '10px 24px' }}>
                Gửi yêu cầu ngay
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
