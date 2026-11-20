import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MenuItem } from '../../types';
import { formatVND } from '../../utils/dinhDang';
import {
  Plus,
  Edit,
  Trash2,
  Flame,
  Sparkles,
  X,
} from 'lucide-react';

export const QuanLyMonAn: React.FC = () => {
  const {
    categories,
    menuItems,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleItemAvailability,
  } = useRestaurant();

  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [price, setPrice] = useState(50000);
  const [categoryId, setCategoryId] = useState('cat-main');
  const [image, setImage] = useState('');
  const [description, setDescription] = useState('');
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isNew, setIsNew] = useState(false);

  const filteredItems = menuItems.filter(item => {
    if (selectedCatId === 'all') return true;
    return item.categoryId === selectedCatId;
  });

  const handleOpenAdd = () => {
    setEditingItem(null);
    setName('');
    setPrice(50000);
    setCategoryId(categories[1]?.id || 'cat-main');
    setImage('https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80');
    setDescription('');
    setIsBestSeller(false);
    setIsNew(false);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: MenuItem) => {
    setEditingItem(item);
    setName(item.name);
    setPrice(item.price);
    setCategoryId(item.categoryId);
    setImage(item.image);
    setDescription(item.description);
    setIsBestSeller(!!item.isBestSeller);
    setIsNew(!!item.isNew);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingItem) {
      updateMenuItem(editingItem.id, {
        name,
        price: Number(price),
        categoryId,
        image,
        description,
        isBestSeller,
        isNew,
      });
    } else {
      addMenuItem({
        name,
        price: Number(price),
        categoryId,
        image,
        description,
        ingredients: ['Nguyên liệu tươi sạch chọn lọc'],
        sizes: [{ id: 'sz-std', name: 'Tiêu chuẩn', price: 0 }],
        toppings: [],
        isAvailable: true,
        isBestSeller,
        isNew,
      });
    }
    setIsModalOpen(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
            Quản Lý Thực Đơn & Món Ăn
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Cập nhật giá, hình ảnh, phân loại và bật/tắt tình trạng còn hàng theo thời gian thực
          </p>
        </div>

        <button onClick={handleOpenAdd} className="btn btn-primary btn-sm">
          <Plus size={16} /> Thêm món mới
        </button>
      </div>

      {/* Danh mục lọc nhanh */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '6px' }}>
        <button
          onClick={() => setSelectedCatId('all')}
          style={{
            padding: '7px 14px',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.82rem',
            fontWeight: selectedCatId === 'all' ? 700 : 500,
            background: selectedCatId === 'all' ? 'var(--primary)' : '#ffffff',
            color: selectedCatId === 'all' ? '#ffffff' : 'var(--text-main)',
            border: selectedCatId === 'all' ? 'none' : '1px solid var(--border-light)',
          }}
        >
          Tất cả món ({menuItems.length})
        </button>
        {categories.filter(c => c.id !== 'cat-all').map(c => (
          <button
            key={c.id}
            onClick={() => setSelectedCatId(c.id)}
            style={{
              padding: '7px 14px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.82rem',
              fontWeight: selectedCatId === c.id ? 700 : 500,
              background: selectedCatId === c.id ? 'var(--primary)' : '#ffffff',
              color: selectedCatId === c.id ? '#ffffff' : 'var(--text-main)',
              border: selectedCatId === c.id ? 'none' : '1px solid var(--border-light)',
              whiteSpace: 'nowrap',
            }}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Bảng danh sách món */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-light)', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '14px 18px' }}>Món ăn</th>
                <th style={{ padding: '14px 18px' }}>Danh mục</th>
                <th style={{ padding: '14px 18px' }}>Giá bán</th>
                <th style={{ padding: '14px 18px' }}>Đặc điểm</th>
                <th style={{ padding: '14px 18px' }}>Trạng thái phục vụ</th>
                <th style={{ padding: '14px 18px', textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map(item => {
                const cat = categories.find(c => c.id === item.categoryId);
                return (
                  <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <img
                          src={item.image}
                          alt={item.name}
                          style={{ width: '48px', height: '48px', borderRadius: '8px', objectFit: 'cover' }}
                        />
                        <div>
                          <div style={{ fontWeight: 800, color: '#0f172a' }}>{item.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.description}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px', color: 'var(--text-muted)' }}>
                      {cat?.name || 'Món chính'}
                    </td>
                    <td style={{ padding: '14px 18px', fontWeight: 800, color: 'var(--primary)' }}>
                      {formatVND(item.price)}
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        {item.isBestSeller && (
                          <span className="badge badge-tag-bestseller" style={{ fontSize: '0.7rem' }}>
                            <Flame size={11} /> Bán chạy
                          </span>
                        )}
                        {item.isNew && (
                          <span className="badge badge-tag-new" style={{ fontSize: '0.7rem' }}>
                            <Sparkles size={11} /> Mới
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      <button
                        onClick={() => toggleItemAvailability(item.id)}
                        className={`badge ${item.isAvailable ? 'badge-available' : 'badge-maintenance'}`}
                        style={{ cursor: 'pointer', padding: '6px 12px' }}
                        title="Bấm để đổi CÒN HÀNG / HẾT HÀNG"
                      >
                        {item.isAvailable ? '🟢 Còn hàng' : '⚫ Tạm hết'}
                      </button>
                    </td>
                    <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <button
                          onClick={() => handleOpenEdit(item)}
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '5px 8px' }}
                          title="Chỉnh sửa"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => deleteMenuItem(item.id)}
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '5px 8px', color: '#ef4444' }}
                          title="Xóa món"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Thêm / Sửa món */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>
                {editingItem ? 'Chỉnh Sửa Món Ăn' : 'Thêm Món Mới'}
              </h3>
              <button onClick={() => setIsModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ padding: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Tên món ăn:</label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="form-input"
                    placeholder="Ví dụ: Phở Bò Tái Lăn, Cơm Gà..."
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Giá bán (VNĐ):</label>
                    <input
                      type="number"
                      step={1000}
                      value={price}
                      onChange={e => setPrice(Number(e.target.value))}
                      className="form-input"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Danh mục:</label>
                    <select
                      value={categoryId}
                      onChange={e => setCategoryId(e.target.value)}
                      className="form-select"
                    >
                      {categories.filter(c => c.id !== 'cat-all').map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Link ảnh món (URL):</label>
                  <input
                    type="url"
                    value={image}
                    onChange={e => setImage(e.target.value)}
                    className="form-input"
                    placeholder="https://..."
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Mô tả hấp dẫn về món:</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    className="form-textarea"
                    placeholder="Hương vị đậm đà, thịt bò mềm ngọt..."
                  />
                </div>

                <div style={{ display: 'flex', gap: '20px', marginTop: '10px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={isBestSeller}
                      onChange={e => setIsBestSeller(e.target.checked)}
                    />
                    <span>Gắn nhãn <strong>Bán chạy (Best Seller)</strong></span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={isNew}
                      onChange={e => setIsNew(e.target.checked)}
                    />
                    <span>Gắn nhãn <strong>Món mới (New)</strong></span>
                  </label>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingItem ? 'Lưu thay đổi' : 'Thêm món vào menu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
