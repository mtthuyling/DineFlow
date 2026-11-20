import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { Branch } from '../../types';
import { Plus, Edit, Trash2, MapPin, Phone, Clock, Store, X } from 'lucide-react';

export const QuanLyChiNhanh: React.FC = () => {
  const { branches, addBranch, updateBranch, deleteBranch } = useRestaurant();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [openHours, setOpenHours] = useState('08:00 - 22:30');
  const [status, setStatus] = useState<'open' | 'closed' | 'maintenance'>('open');

  const handleOpenAdd = () => {
    setEditingBranch(null);
    setName('');
    setAddress('');
    setPhone('');
    setOpenHours('08:00 - 22:30');
    setStatus('open');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (b: Branch) => {
    setEditingBranch(b);
    setName(b.name);
    setAddress(b.address);
    setPhone(b.phone);
    setOpenHours(b.openHours);
    setStatus(b.status);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingBranch) {
      updateBranch(editingBranch.id, { name, address, phone, openHours, status });
    } else {
      addBranch({ name, address, phone, openHours, status });
    }
    setIsModalOpen(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
            Quản Lý Chuỗi Chi Nhánh Nhà Hàng
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Quản lý tập trung các chi nhánh F&B, giờ hoạt động và thông tin liên hệ
          </p>
        </div>
        <button onClick={handleOpenAdd} className="btn btn-primary btn-sm">
          <Plus size={16} /> Thêm chi nhánh mới
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        {branches.map(b => (
          <div key={b.id} className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Store size={20} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>{b.name}</h3>
                    <span className={`badge badge-${b.status === 'open' ? 'available' : 'maintenance'}`} style={{ fontSize: '0.7rem' }}>
                      {b.status === 'open' ? '🟢 Đang hoạt động' : '🔴 Tạm đóng cửa'}
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '6px', margin: '14px 0' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                  <MapPin size={15} color="var(--primary)" style={{ marginTop: '2px', flexShrink: 0 }} />
                  <span>{b.address}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Phone size={15} color="var(--primary)" />
                  <span>{b.phone}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Clock size={15} color="var(--primary)" />
                  <span>{b.openHours}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
              <button onClick={() => handleOpenEdit(b)} className="btn btn-secondary btn-sm">
                <Edit size={14} /> Chỉnh sửa
              </button>
              {branches.length > 1 && (
                <button onClick={() => deleteBranch(b.id)} className="btn btn-secondary btn-sm" style={{ color: '#ef4444' }}>
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>
                {editingBranch ? 'Chỉnh Sửa Chi Nhánh' : 'Thêm Chi Nhánh Mới'}
              </h3>
              <button onClick={() => setIsModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ padding: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Tên chi nhánh:</label>
                  <input type="text" value={name} onChange={e => setName(e.target.value)} className="form-input" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Địa chỉ:</label>
                  <input type="text" value={address} onChange={e => setAddress(e.target.value)} className="form-input" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Số điện thoại hotline:</label>
                  <input type="text" value={phone} onChange={e => setPhone(e.target.value)} className="form-input" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Giờ hoạt động:</label>
                  <input type="text" value={openHours} onChange={e => setOpenHours(e.target.value)} className="form-input" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Trạng thái:</label>
                  <select value={status} onChange={e => setStatus(e.target.value as any)} className="form-select">
                    <option value="open">🟢 Đang hoạt động (Open)</option>
                    <option value="closed">🔴 Đóng cửa (Closed)</option>
                    <option value="maintenance">⚫ Bảo trì (Maintenance)</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">Hủy</button>
                <button type="submit" className="btn btn-primary">{editingBranch ? 'Cập nhật' : 'Tạo chi nhánh'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
