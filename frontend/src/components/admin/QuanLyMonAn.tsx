import React, { useState, useRef, useMemo } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MenuItem } from '../../types';
import { formatVND } from '../../utils/dinhDang';
import { ChinhSuaAnhMonModal, compressImageFileToDataUrl } from '../common/ChinhSuaAnhMonModal';
import {
  Plus,
  Pencil,
  Trash2,
  Sparkles,
  Camera,
  Upload,
  Search,
  RefreshCw,
  Coffee,
  Tag,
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
    addCategory,
  } = useRestaurant();

  const [activeSubTab, setActiveSubTab] = useState<'items' | 'categories' | 'toppings'>('items');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [quickImageItem, setQuickImageItem] = useState<MenuItem | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const realCategories = useMemo(
    () => categories.filter(c => c.id !== 'cat-all'),
    [categories]
  );

  // Tập hợp danh sách tất cả Topping trên hệ thống
  const allToppings = useMemo(() => {
    const map = new Map<string, { id: string; name: string; price: number; count: number }>();
    menuItems.forEach(item => {
      item.toppings.forEach(t => {
        const key = t.name.toLowerCase();
        const existing = map.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          map.set(key, { id: t.id, name: t.name, price: t.price, count: 1 });
        }
      });
    });
    return Array.from(map.values());
  }, [menuItems]);

  // Form states cho Thêm/Sửa món
  const [name, setName] = useState('');
  const [price, setPrice] = useState(50000);
  const [categoryId, setCategoryId] = useState('cat-main');
  const [image, setImage] = useState('');
  const [description, setDescription] = useState('');
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isNew, setIsNew] = useState(false);

  const filteredItems = useMemo(() => {
    return menuItems.filter(item => {
      if (selectedCatId !== 'all' && item.categoryId !== selectedCatId) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchDesc = item.description.toLowerCase().includes(q);
        const matchIng = item.ingredients.some(i => i.toLowerCase().includes(q));
        if (!matchName && !matchDesc && !matchIng) return false;
      }
      return true;
    });
  }, [menuItems, selectedCatId, searchQuery]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setName('');
    setPrice(50000);
    setCategoryId(realCategories[0]?.id || 'cat-main');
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
        description: description || 'Hương vị tuyển chọn được chế biến tươi mới mỗi ngày.',
        ingredients: ['Nguyên liệu tươi sạch chọn lọc'],
        sizes: [
          { id: 'sz-m', name: 'M', price: 0 },
          { id: 'sz-l', name: 'L', price: 15000 },
        ],
        toppings: [
          { id: 'top-def-1', name: 'Thêm phần đặc biệt', price: 20000 },
        ],
        isAvailable: true,
        isBestSeller,
        isNew,
      });
    }
    setIsModalOpen(false);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    addCategory({
      name: newCategoryName.trim(),
      iconName: 'Utensils',
      displayOrder: categories.length + 1,
      active: true,
    });
    setNewCategoryName('');
  };

  const getSizeBadgeLabel = (item: MenuItem) => {
    if (!item.sizes || item.sizes.length === 0) return 'SIZES TIÊU CHUẨN';
    if (item.sizes.length === 1) return 'SIZES M / L';
    const shortNames = item.sizes.map(s => {
      const n = s.name.toUpperCase();
      if (n.includes('NHỎ') || n === 'S') return 'S';
      if (n.includes('VỪA') || n.includes('TIÊU CHUẨN') || n === 'M') return 'M';
      if (n.includes('LỚN') || n === 'L') return 'L';
      if (n.includes('ĐẶC BIỆT') || n === 'XL') return 'XL';
      return n.slice(0, 4);
    });
    return `SIZES ${shortNames.join(' / ')}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header giống hình mẫu: HỆ THỐNG QUẢN LÝ THỰC ĐƠN & TOPPING */}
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
              color: '#D46743',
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
                background: '#D46743',
                display: 'inline-block',
              }}
            />
            <span>HỆ THỐNG QUẢN LÝ THỰC ĐƠN & TOPPING</span>
          </div>
          <h1
            style={{
              fontSize: '1.7rem',
              fontWeight: 900,
              color: '#3d1e12',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Quản Lý Thực Đơn & Topping
          </h1>
          <p style={{ fontSize: '0.84rem', color: '#8c624c', margin: '4px 0 0 0' }}>
            Quản lý toàn diện món ăn, đồ uống, biến thể kích cỡ và topping kèm theo cửa hàng
          </p>
        </div>

        {/* Nút Làm mới & + Thêm món mới */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCatId('all');
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '999px',
              background: '#ffffff',
              border: '1px solid #f2d2b3',
              color: '#3d1e12',
              fontSize: '0.8rem',
              fontWeight: 700,
              boxShadow: '0 2px 6px rgba(61, 30, 18, 0.04)',
            }}
          >
            <RefreshCw size={13} />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 18px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, #D46743, #E89B5B)',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 700,
              boxShadow: '0 4px 12px rgba(212, 103, 67, 0.25)',
            }}
          >
            <Plus size={15} />
            <span>Thêm món mới</span>
          </button>
        </div>
      </div>

      {/* 3 Sub-Tabs Pill: Món ăn & Đồ uống | Danh mục | Topping & Món kèm */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
          paddingBottom: '16px',
          borderBottom: '1px solid #f5dec6',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveSubTab('items')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '9px 18px',
            borderRadius: '999px',
            fontSize: '0.82rem',
            fontWeight: 800,
            background: activeSubTab === 'items' ? 'linear-gradient(135deg, #D46743, #E89B5B)' : '#ffffff',
            color: activeSubTab === 'items' ? '#ffffff' : '#3d1e12',
            border: activeSubTab === 'items' ? 'none' : '1px solid #f2d2b3',
            boxShadow: activeSubTab === 'items' ? '0 4px 12px rgba(212, 103, 67, 0.22)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <Coffee size={15} />
          <span>Món ăn & Đồ uống ({menuItems.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('categories')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '9px 18px',
            borderRadius: '999px',
            fontSize: '0.82rem',
            fontWeight: 800,
            background: activeSubTab === 'categories' ? 'linear-gradient(135deg, #D46743, #E89B5B)' : '#ffffff',
            color: activeSubTab === 'categories' ? '#ffffff' : '#3d1e12',
            border: activeSubTab === 'categories' ? 'none' : '1px solid #f2d2b3',
            boxShadow: activeSubTab === 'categories' ? '0 4px 12px rgba(212, 103, 67, 0.22)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <Tag size={15} />
          <span>Danh mục ({realCategories.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('toppings')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '9px 18px',
            borderRadius: '999px',
            fontSize: '0.82rem',
            fontWeight: 800,
            background: activeSubTab === 'toppings' ? 'linear-gradient(135deg, #D46743, #E89B5B)' : '#ffffff',
            color: activeSubTab === 'toppings' ? '#ffffff' : '#3d1e12',
            border: activeSubTab === 'toppings' ? 'none' : '1px solid #f2d2b3',
            boxShadow: activeSubTab === 'toppings' ? '0 4px 12px rgba(212, 103, 67, 0.22)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <Sparkles size={15} color={activeSubTab === 'toppings' ? '#ffffff' : '#E89B5B'} />
          <span>Topping & Món kèm ({allToppings.length})</span>
        </button>
      </div>

      {activeSubTab === 'items' && (
        <>
          {/* Thanh tìm kiếm & Bộ lọc Danh mục bo tròn giống hình mẫu */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '20px',
              border: '1px solid #f2d2b3',
              padding: '12px 18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              boxShadow: '0 4px 14px rgba(212, 103, 67, 0.04)',
            }}
          >
            {/* Ô tìm kiếm bên trái */}
            <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '420px' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#9c7a65',
                }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Tìm tên món, hương vị hoặc nguyên liệu..."
                style={{
                  width: '100%',
                  padding: '9px 14px 9px 38px',
                  borderRadius: '999px',
                  border: '1px solid #f2d2b3',
                  background: '#fffaf4',
                  fontSize: '0.82rem',
                  color: '#3d1e12',
                  outline: 'none',
                }}
              />
            </div>

            {/* Dropdown chọn Danh mục bên phải */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#8c624c' }}>Danh mục:</span>
              <select
                value={selectedCatId}
                onChange={e => setSelectedCatId(e.target.value)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '999px',
                  border: '1px solid #f2d2b3',
                  background: '#fffaf4',
                  color: '#3d1e12',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                <option value="all">Tất cả danh mục</option>
                {realCategories.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Lưới 4 cột Thẻ món ăn giống hình mẫu */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(238px, 1fr))',
              gap: '18px',
            }}
          >
            {filteredItems.map(item => {
              const cat = categories.find(c => c.id === item.categoryId);
              return (
                <div
                  key={item.id}
                  style={{
                    background: '#ffffff',
                    borderRadius: '22px',
                    border: '1px solid #f2d2b3',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 16px rgba(212, 103, 67, 0.05)',
                    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                  }}
                >
                  <div>
                    {/* Khung ảnh bo tròn + Nhãn Danh mục góc trái trên + Nhãn SIZES góc phải dưới + Nút Đổi ảnh */}
                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        height: '185px',
                        borderRadius: '16px',
                        overflow: 'hidden',
                        marginBottom: '12px',
                        background: '#fff5eb',
                      }}
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          opacity: item.isAvailable ? 1 : 0.6,
                        }}
                        loading="lazy"
                      />

                      {/* Nhãn Danh mục góc trái trên */}
                      <span
                        style={{
                          position: 'absolute',
                          top: '10px',
                          left: '10px',
                          background: 'rgba(42, 21, 12, 0.82)',
                          color: '#ffffff',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: '999px',
                          backdropFilter: 'blur(4px)',
                        }}
                      >
                        {cat?.name || 'Món chính'}
                      </span>

                      {/* Nút Đổi ảnh trực tiếp góc phải trên */}
                      <button
                        type="button"
                        onClick={() => setQuickImageItem(item)}
                        style={{
                          position: 'absolute',
                          top: '10px',
                          right: '10px',
                          background: 'rgba(212, 103, 67, 0.92)',
                          color: '#ffffff',
                          border: '1px solid rgba(255, 234, 211, 0.6)',
                          borderRadius: '999px',
                          padding: '4px 9px',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          cursor: 'pointer',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                        }}
                        title="Đổi ảnh món ăn trực tiếp"
                      >
                        <Camera size={12} />
                        <span>Đổi ảnh</span>
                      </button>

                      {/* Nhãn SIZES góc phải dưới */}
                      <span
                        style={{
                          position: 'absolute',
                          bottom: '10px',
                          right: '10px',
                          background: 'rgba(42, 21, 12, 0.82)',
                          color: '#ffffff',
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.62rem',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          letterSpacing: '0.02em',
                        }}
                      >
                        {getSizeBadgeLabel(item)}
                      </span>
                    </div>

                    {/* Tên món + Nút trạng thái PHỤC VỤ / TẠM HẾT */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '8px',
                        marginBottom: '6px',
                      }}
                    >
                      <h3
                        style={{
                          fontSize: '0.98rem',
                          fontWeight: 800,
                          color: '#3d1e12',
                          margin: 0,
                          lineHeight: 1.3,
                        }}
                      >
                        {item.name}
                      </h3>

                      <button
                        type="button"
                        onClick={() => toggleItemAvailability(item.id)}
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '0.62rem',
                          fontWeight: 800,
                          background: item.isAvailable ? '#fff5eb' : '#fee2e2',
                          color: item.isAvailable ? '#8c624c' : '#dc2626',
                          border: item.isAvailable ? '1px solid #f2d2b3' : '1px solid #fecaca',
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                        title="Bấm để chuyển đổi trạng thái Phục vụ / Tạm hết"
                      >
                        {item.isAvailable ? 'PHỤC VỤ' : 'TẠM HẾT'}
                      </button>
                    </div>

                    {/* Mô tả món */}
                    <p
                      style={{
                        fontSize: '0.76rem',
                        color: '#8c624c',
                        margin: '0 0 10px 0',
                        lineHeight: 1.45,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        minHeight: '2.2em',
                      }}
                    >
                      {item.description || 'Chưa có mô tả hương vị tuyển chọn.'}
                    </p>

                    {/* Nhãn +Topping (n) */}
                    <div style={{ marginBottom: '12px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '2px 9px',
                          borderRadius: '999px',
                          background: '#fff5eb',
                          border: '1px solid #f2d2b3',
                          color: '#8c624c',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                        }}
                      >
                        +Topping ({item.toppings?.length || 0})
                      </span>
                    </div>
                  </div>

                  {/* Chân thẻ: GIÁ CHUẨN (M) + Giá tiền + Icon Sửa / Xóa */}
                  <div
                    style={{
                      paddingTop: '10px',
                      borderTop: '1px solid #f8ebd9',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-end',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          color: '#9c7a65',
                          letterSpacing: '0.03em',
                          marginBottom: '2px',
                        }}
                      >
                        GIÁ CHUẨN (M)
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.98rem',
                          fontWeight: 800,
                          color: '#3d1e12',
                          letterSpacing: '-0.03em',
                        }}
                      >
                        {formatVND(item.price)}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        style={{
                          padding: '6px',
                          borderRadius: '8px',
                          color: '#8c624c',
                          background: 'transparent',
                        }}
                        title="Chỉnh sửa món"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMenuItem(item.id)}
                        style={{
                          padding: '6px',
                          borderRadius: '8px',
                          color: '#8c624c',
                          background: 'transparent',
                        }}
                        title="Xóa món"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Sub-tab 2: Quản lý Danh mục */}
      {activeSubTab === 'categories' && (
        <div
          style={{
            background: '#ffffff',
            borderRadius: '22px',
            border: '1px solid #f2d2b3',
            padding: '24px',
          }}
        >
          <form
            onSubmit={handleAddCategory}
            style={{ display: 'flex', gap: '10px', marginBottom: '20px', maxWidth: '460px' }}
          >
            <input
              type="text"
              value={newCategoryName}
              onChange={e => setNewCategoryName(e.target.value)}
              placeholder="Nhập tên danh mục mới..."
              className="form-input"
              style={{ borderRadius: '999px' }}
            />
            <button type="submit" className="btn btn-primary btn-sm" style={{ borderRadius: '999px', whiteSpace: 'nowrap' }}>
              <Plus size={15} /> Thêm danh mục
            </button>
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '14px' }}>
            {realCategories.map(cat => {
              const count = menuItems.filter(m => m.categoryId === cat.id).length;
              return (
                <div
                  key={cat.id}
                  style={{
                    padding: '16px 18px',
                    borderRadius: '16px',
                    border: '1px solid #f2d2b3',
                    background: '#fff9f2',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800, color: '#3d1e12', fontSize: '0.94rem' }}>{cat.name}</div>
                    <div style={{ fontSize: '0.76rem', color: '#8c624c', marginTop: '2px' }}>{count} món đang phục vụ</div>
                  </div>
                  <Tag size={17} color="#D46743" />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sub-tab 3: Danh sách Topping & Món kèm */}
      {activeSubTab === 'toppings' && (
        <div
          style={{
            background: '#ffffff',
            borderRadius: '22px',
            border: '1px solid #f2d2b3',
            padding: '24px',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '14px' }}>
            {allToppings.map(top => (
              <div
                key={top.id}
                style={{
                  padding: '16px 18px',
                  borderRadius: '16px',
                  border: '1px solid #f2d2b3',
                  background: '#fff9f2',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, color: '#3d1e12', fontSize: '0.92rem' }}>{top.name}</div>
                  <div style={{ fontSize: '0.74rem', color: '#8c624c', marginTop: '2px' }}>
                    Áp dụng cho {top.count} món
                  </div>
                </div>
                <span
                  style={{
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    color: '#D46743',
                    background: '#FFEAD3',
                    padding: '4px 10px',
                    borderRadius: '999px',
                  }}
                >
                  +{formatVND(top.price)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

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
                    placeholder="Ví dụ: Phở Bò Tái Lăn, Trà Đào Cam Sả..."
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Giá chuẩn (VNĐ):</label>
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
                      {realCategories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="form-label" style={{ margin: 0 }}>Ảnh món ăn (Tải từ máy hoặc nhập Link URL):</label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const dataUrl = await compressImageFileToDataUrl(file);
                          setImage(dataUrl);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                    >
                      <Upload size={13} />
                      <span>Tải ảnh từ máy</span>
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    {image && (
                      <img
                        src={image}
                        alt="Xem trước"
                        style={{ width: '52px', height: '52px', borderRadius: '8px', objectFit: 'cover', border: '1px solid var(--border-light)', flexShrink: 0 }}
                      />
                    )}
                    <input
                      type="text"
                      value={image}
                      onChange={e => setImage(e.target.value)}
                      className="form-input"
                      placeholder="https://... hoặc tải tệp ảnh từ máy"
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Mô tả hương vị:</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    className="form-textarea"
                    placeholder="Hương vị đậm đà, nguyên liệu tươi ngon..."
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

      {/* Modal Đổi ảnh nhanh trực tiếp */}
      <ChinhSuaAnhMonModal
        item={quickImageItem}
        onClose={() => setQuickImageItem(null)}
        onSaveImage={(itemId, newImageUrl) => updateMenuItem(itemId, { image: newImageUrl })}
      />
    </div>
  );
};
