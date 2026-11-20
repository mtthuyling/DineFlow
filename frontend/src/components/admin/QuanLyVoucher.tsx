import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatVND } from '../../utils/dinhDang';
import { Plus, Tag, X } from 'lucide-react';

export const QuanLyVoucher: React.FC = () => {
  const { vouchers, addVoucher, toggleVoucherStatus } = useRestaurant();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState(20);
  const [minOrderValue, setMinOrderValue] = useState(100000);
  const [maxDiscount, setMaxDiscount] = useState<number>(50000);
  const [validTo] = useState('2026-12-31');
  const [usageLimit] = useState(500);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    addVoucher({
      code: code.trim().toUpperCase(),
      description,
      discountType,
      discountValue: Number(discountValue),
      minOrderValue: Number(minOrderValue),
      maxDiscount: discountType === 'percent' ? Number(maxDiscount) : undefined,
      validFrom: '2026-01-01',
      validTo,
      usageLimit: Number(usageLimit),
      isActive: true,
    });
    setIsModalOpen(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
            Quản Lý Khuyến Mãi & Mã Giảm Giá
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Thiết lập các mã voucher chiết khấu % hoặc số tiền cố định cho khách hàng
          </p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="btn btn-primary btn-sm">
          <Plus size={16} /> Tạo mã voucher mới
        </button>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-light)', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '14px 18px' }}>Mã Voucher</th>
                <th style={{ padding: '14px 18px' }}>Mức giảm</th>
                <th style={{ padding: '14px 18px' }}>Đơn tối thiểu</th>
                <th style={{ padding: '14px 18px' }}>Lượt đã dùng</th>
                <th style={{ padding: '14px 18px' }}>Hạn sử dụng</th>
                <th style={{ padding: '14px 18px' }}>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {vouchers.map(v => (
                <tr key={v.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '14px 18px' }}>
                    <div style={{ fontWeight: 800, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Tag size={15} />
                      <span>{v.code}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{v.description}</div>
                  </td>
                  <td style={{ padding: '14px 18px', fontWeight: 700 }}>
                    {v.discountType === 'percent' ? `${v.discountValue}% (Tối đa ${formatVND(v.maxDiscount || 0)})` : formatVND(v.discountValue)}
                  </td>
                  <td style={{ padding: '14px 18px', color: 'var(--text-muted)' }}>
                    {formatVND(v.minOrderValue)}
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    {v.usedCount} / {v.usageLimit}
                  </td>
                  <td style={{ padding: '14px 18px', color: 'var(--text-muted)' }}>
                    {v.validTo}
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <button
                      onClick={() => toggleVoucherStatus(v.id)}
                      className={`badge ${v.isActive ? 'badge-available' : 'badge-maintenance'}`}
                      style={{ cursor: 'pointer' }}
                    >
                      {v.isActive ? '🟢 Đang áp dụng' : '⚫ Đã dừng'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>Tạo Voucher Khuyến Mãi Mới</h3>
              <button onClick={() => setIsModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ padding: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Mã code voucher:</label>
                  <input type="text" placeholder="VD: TET2026, SUMMER10..." value={code} onChange={e => setCode(e.target.value)} className="form-input" style={{ textTransform: 'uppercase' }} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Mô tả chương trình:</label>
                  <input type="text" placeholder="Giảm 20% cho khách đặt tại bàn..." value={description} onChange={e => setDescription(e.target.value)} className="form-input" required />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Loại giảm giá:</label>
                    <select value={discountType} onChange={e => setDiscountType(e.target.value as any)} className="form-select">
                      <option value="percent">Giảm theo Phần trăm (%)</option>
                      <option value="fixed">Giảm số tiền cố định (VNĐ)</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Giá trị giảm:</label>
                    <input type="number" value={discountValue} onChange={e => setDiscountValue(Number(e.target.value))} className="form-input" required />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Đơn tối thiểu (VNĐ):</label>
                    <input type="number" step={10000} value={minOrderValue} onChange={e => setMinOrderValue(Number(e.target.value))} className="form-input" required />
                  </div>
                  {discountType === 'percent' && (
                    <div className="form-group">
                      <label className="form-label">Giảm tối đa (VNĐ):</label>
                      <input type="number" step={5000} value={maxDiscount} onChange={e => setMaxDiscount(Number(e.target.value))} className="form-input" />
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">Hủy</button>
                <button type="submit" className="btn btn-primary">Lưu Voucher</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
