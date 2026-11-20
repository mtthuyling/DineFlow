import React, { useState, useRef, useMemo } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MenuItem, ToppingOption, ComboItem } from '../../types';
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
  Check,
  X,
  AlertTriangle,
  Package,
  CloudUpload,
} from 'lucide-react';

const COMMON_ALLERGENS = [
  '🦐 Hải sản / Tôm',
  '🥜 Đậu phộng / Lạc',
  '🥛 Sữa / Kem / Bơ',
  '🥚 Trứng',
  '🌾 Gluten / Lúa mì',
  '🫘 Đậu nành',
  '🌶️ Ớt / Cay nồng',
  '🌰 Các loại hạt / Mè',
];

export const QuanLyMonAn: React.FC = () => {
  const {
    categories,
    menuItems,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleItemAvailability,
    addCategory,
    updateCategory,
    deleteCategory,
    cloudSyncStatus,
    pushAllDataToCloud,
  } = useRestaurant();

  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [cloudNotice, setCloudNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [activeSubTab, setActiveSubTab] = useState<'items' | 'categories' | 'toppings'>('items');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [quickImageItem, setQuickImageItem] = useState<MenuItem | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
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
  const [toppings, setToppings] = useState<ToppingOption[]>([]);
  const [newToppingName, setNewToppingName] = useState('');
  const [newToppingPrice, setNewToppingPrice] = useState<number>(15000);
  const [allergens, setAllergens] = useState<string[]>([]);
  const [allergyNote, setAllergyNote] = useState('');
  const [comboItems, setComboItems] = useState<ComboItem[]>([]);
  const [selectedComboMenuId, setSelectedComboMenuId] = useState('');
  const [customComboName, setCustomComboName] = useState('');
  const [comboItemQty, setComboItemQty] = useState<number>(1);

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
    setToppings([{ id: `top-${Date.now()}`, name: 'Thêm phần đặc biệt', price: 20000 }]);
    setNewToppingName('');
    setNewToppingPrice(15000);
    setAllergens([]);
    setAllergyNote('');
    setComboItems([]);
    setSelectedComboMenuId('');
    setCustomComboName('');
    setComboItemQty(1);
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
    setToppings(item.toppings ? [...item.toppings] : []);
    setNewToppingName('');
    setNewToppingPrice(15000);
    setAllergens(item.allergens ? [...item.allergens] : []);
    setAllergyNote(item.allergyNote || '');
    setComboItems(item.comboItems ? item.comboItems.map(c => ({ ...c })) : []);
    setSelectedComboMenuId('');
    setCustomComboName('');
    setComboItemQty(1);
    setIsModalOpen(true);
  };

  const handleAddComboItem = () => {
    const qty = Math.max(1, Number(comboItemQty) || 1);
    if (selectedComboMenuId) {
      const target = menuItems.find(m => m.id === selectedComboMenuId);
      if (!target) return;
      setComboItems(prev => {
        const existing = prev.find(c => c.menuItemId === target.id);
        if (existing) {
          return prev.map(c =>
            c.menuItemId === target.id ? { ...c, quantity: c.quantity + qty } : c
          );
        }
        return [
          ...prev,
          {
            id: `cb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            menuItemId: target.id,
            name: target.name,
            quantity: qty,
          },
        ];
      });
      setSelectedComboMenuId('');
      setComboItemQty(1);
      return;
    }

    const trimmed = customComboName.trim();
    if (!trimmed) return;
    setComboItems(prev => [
      ...prev,
      {
        id: `cb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        quantity: qty,
      },
    ]);
    setCustomComboName('');
    setComboItemQty(1);
  };

  const handleUpdateComboQty = (comboItemId: string, delta: number) => {
    setComboItems(prev =>
      prev
        .map(c => (c.id === comboItemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter(c => c.quantity > 0)
    );
  };

  const handleRemoveComboItem = (comboItemId: string) => {
    setComboItems(prev => prev.filter(c => c.id !== comboItemId));
  };

  const handleAddToppingItem = () => {
    const trimmed = newToppingName.trim();
    if (!trimmed) return;
    const priceValue = Math.max(0, Number(newToppingPrice) || 0);
    setToppings(prev => [
      ...prev,
      {
        id: `top-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        price: priceValue,
      },
    ]);
    setNewToppingName('');
    setNewToppingPrice(15000);
  };

  const handleRemoveToppingItem = (toppingId: string) => {
    setToppings(prev => prev.filter(t => t.id !== toppingId));
  };

  const handleToggleAllergen = (allergen: string) => {
    setAllergens(prev =>
      prev.includes(allergen) ? prev.filter(a => a !== allergen) : [...prev, allergen]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanedAllergyNote = allergyNote.trim();

    if (editingItem) {
      updateMenuItem(editingItem.id, {
        name,
        price: Number(price),
        categoryId,
        image,
        description,
        isBestSeller,
        isNew,
        toppings,
        allergens,
        allergyNote: cleanedAllergyNote || undefined,
        isCombo: comboItems.length > 0,
        comboItems,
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
        toppings,
        isAvailable: true,
        isBestSeller,
        isNew,
        allergens,
        allergyNote: cleanedAllergyNote || undefined,
        isCombo: comboItems.length > 0,
        comboItems,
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
            <span>HỆ THỐNG QUẢN LÝ THỰC ĐƠN & TOPPING</span>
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
            Quản Lý Thực Đơn & Topping
          </h1>
          <p style={{ fontSize: '0.84rem', color: '#7b5b3c', margin: '4px 0 0 0' }}>
            Quản lý toàn diện món ăn, đồ uống, biến thể kích cỡ và topping kèm theo cửa hàng
          </p>
        </div>

        {/* Nút Đồng bộ Cloud, Làm mới & + Thêm món mới */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={isSyncingCloud}
            onClick={async () => {
              setIsSyncingCloud(true);
              setCloudNotice(null);
              const res = await pushAllDataToCloud();
              setCloudNotice({ ok: res.ok, text: res.message });
              setIsSyncingCloud(false);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '999px',
              background: cloudSyncStatus === 'connected' ? '#97A87A' : '#ffffff',
              border: '1px solid #A8BBA3',
              color: cloudSyncStatus === 'connected' ? '#ffffff' : '#533416',
              fontSize: '0.8rem',
              fontWeight: 700,
              boxShadow: '0 2px 6px rgba(83, 52, 22, 0.06)',
            }}
            title="Đẩy toàn bộ món ăn & danh mục hiện tại lên Firebase Firestore để hiển thị đồng bộ trên Vercel và mọi thiết bị"
          >
            <CloudUpload size={14} />
            <span>{isSyncingCloud ? 'Đang đồng bộ...' : 'Đồng bộ Cloud'}</span>
          </button>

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
              border: '1px solid #A8BBA3',
              color: '#533416',
              fontSize: '0.8rem',
              fontWeight: 700,
              boxShadow: '0 2px 6px rgba(83, 52, 22, 0.04)',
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
              background: 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 700,
              boxShadow: '0 4px 12px rgba(219, 149, 88, 0.25)',
            }}
          >
            <Plus size={15} />
            <span>Thêm món mới</span>
          </button>
        </div>
      </div>

      {/* Thông báo kết quả đồng bộ Firebase Cloud */}
      {cloudNotice && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '14px',
            background: cloudNotice.ok ? '#FCF9EA' : '#fef2f2',
            border: `1px solid ${cloudNotice.ok ? '#97A87A' : '#fecaca'}`,
            color: cloudNotice.ok ? '#3d4d2c' : '#991b1b',
            fontSize: '0.82rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <span>{cloudNotice.text}</span>
          <button type="button" onClick={() => setCloudNotice(null)} style={{ color: 'inherit' }}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* 3 Sub-Tabs Pill: Món ăn & Đồ uống | Danh mục | Topping & Món kèm */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
          paddingBottom: '16px',
          borderBottom: '1px solid #FCF9EA',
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
            background: activeSubTab === 'items' ? 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)' : '#ffffff',
            color: activeSubTab === 'items' ? '#ffffff' : '#533416',
            border: activeSubTab === 'items' ? 'none' : '1px solid #A8BBA3',
            boxShadow: activeSubTab === 'items' ? '0 4px 12px rgba(219, 149, 88, 0.22)' : 'none',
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
            background: activeSubTab === 'categories' ? 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)' : '#ffffff',
            color: activeSubTab === 'categories' ? '#ffffff' : '#533416',
            border: activeSubTab === 'categories' ? 'none' : '1px solid #A8BBA3',
            boxShadow: activeSubTab === 'categories' ? '0 4px 12px rgba(219, 149, 88, 0.22)' : 'none',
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
            background: activeSubTab === 'toppings' ? 'linear-gradient(135deg, #DB9558 0%, #DB9558 100%)' : '#ffffff',
            color: activeSubTab === 'toppings' ? '#ffffff' : '#533416',
            border: activeSubTab === 'toppings' ? 'none' : '1px solid #A8BBA3',
            boxShadow: activeSubTab === 'toppings' ? '0 4px 12px rgba(219, 149, 88, 0.22)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <Sparkles size={15} color={activeSubTab === 'toppings' ? '#ffffff' : '#A8BBA3'} />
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
              border: '1px solid #A8BBA3',
              padding: '12px 18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              boxShadow: '0 4px 14px rgba(219, 149, 88, 0.04)',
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
                  color: '#8c6d4e',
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
                  border: '1px solid #A8BBA3',
                  background: '#FCF9EA',
                  fontSize: '0.82rem',
                  color: '#533416',
                  outline: 'none',
                }}
              />
            </div>

            {/* Dropdown chọn Danh mục bên phải */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#7b5b3c' }}>Danh mục:</span>
              <select
                value={selectedCatId}
                onChange={e => setSelectedCatId(e.target.value)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '999px',
                  border: '1px solid #A8BBA3',
                  background: '#FCF9EA',
                  color: '#533416',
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
                    border: '1px solid #A8BBA3',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 16px rgba(219, 149, 88, 0.05)',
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
                        background: '#FCF9EA',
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
                          background: 'rgba(83, 52, 22, 0.82)',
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
                          background: 'rgba(219, 149, 88, 0.92)',
                          color: '#ffffff',
                          border: '1px solid rgba(255, 246, 218, 0.6)',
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
                          background: 'rgba(83, 52, 22, 0.82)',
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
                          color: '#533416',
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
                          background: item.isAvailable ? '#FCF9EA' : '#fee2e2',
                          color: item.isAvailable ? '#7b5b3c' : '#dc2626',
                          border: item.isAvailable ? '1px solid #A8BBA3' : '1px solid #fecaca',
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
                        color: '#7b5b3c',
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

                    {/* Nhãn +Topping (n) & Cảnh báo dị ứng */}
                    <div style={{ marginBottom: '12px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '2px 9px',
                          borderRadius: '999px',
                          background: '#FCF9EA',
                          border: '1px solid #A8BBA3',
                          color: '#7b5b3c',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                        }}
                      >
                        +Topping ({item.toppings?.length || 0})
                      </span>
                      {item.comboItems && item.comboItems.length > 0 && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '2px 9px',
                            borderRadius: '999px',
                            background: '#FCF9EA',
                            border: '1px solid #97A87A',
                            color: '#4d603d',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                          }}
                          title={`Combo gồm: ${item.comboItems.map(c => `${c.quantity}x ${c.name}`).join(', ')}`}
                        >
                          <Package size={11} />
                          <span>Combo ({item.comboItems.length} món)</span>
                        </span>
                      )}
                      {((item.allergens && item.allergens.length > 0) || item.allergyNote) && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '2px 9px',
                            borderRadius: '999px',
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            color: '#b91c1c',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                          }}
                          title={
                            [
                              item.allergens && item.allergens.length > 0
                                ? `Dị ứng: ${item.allergens.join(', ')}`
                                : '',
                              item.allergyNote ? `Ghi chú: ${item.allergyNote}` : '',
                            ]
                              .filter(Boolean)
                              .join(' • ')
                          }
                        >
                          <AlertTriangle size={11} />
                          <span>
                            Cảnh báo dị ứng
                            {item.allergens && item.allergens.length > 0 ? ` (${item.allergens.length})` : ''}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Chân thẻ: GIÁ CHUẨN (M) + Giá tiền + Icon Sửa / Xóa */}
                  <div
                    style={{
                      paddingTop: '10px',
                      borderTop: '1px solid #F4E8C4',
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
                          color: '#8c6d4e',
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
                          color: '#533416',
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
                          color: '#7b5b3c',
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
                          color: '#7b5b3c',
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
            border: '1px solid #A8BBA3',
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

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '14px' }}>
            {realCategories.map(cat => {
              const count = menuItems.filter(m => m.categoryId === cat.id).length;
              const isEditing = editingCategoryId === cat.id;

              return (
                <div
                  key={cat.id}
                  style={{
                    padding: '16px 18px',
                    borderRadius: '16px',
                    border: isEditing ? '1.5px solid #DB9558' : '1px solid #A8BBA3',
                    background: isEditing ? '#ffffff' : '#FCF9EA',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    boxShadow: isEditing ? '0 4px 12px rgba(219, 149, 88, 0.12)' : 'none',
                  }}
                >
                  {isEditing ? (
                    <form
                      onSubmit={e => {
                        e.preventDefault();
                        if (editingCategoryName.trim()) {
                          updateCategory(cat.id, { name: editingCategoryName.trim() });
                          setEditingCategoryId(null);
                          setEditingCategoryName('');
                        }
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' }}
                    >
                      <input
                        type="text"
                        value={editingCategoryName}
                        onChange={e => setEditingCategoryName(e.target.value)}
                        className="form-input"
                        style={{ padding: '6px 10px', fontSize: '0.84rem', borderRadius: '10px', flex: 1 }}
                        autoFocus
                        required
                      />
                      <button
                        type="submit"
                        style={{
                          padding: '6px',
                          borderRadius: '8px',
                          background: '#DB9558',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        title="Lưu tên danh mục"
                      >
                        <Check size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategoryId(null);
                          setEditingCategoryName('');
                        }}
                        style={{
                          padding: '6px',
                          borderRadius: '8px',
                          background: '#FCF9EA',
                          color: '#7b5b3c',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        title="Hủy"
                      >
                        <X size={15} />
                      </button>
                    </form>
                  ) : (
                    <>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, color: '#533416', fontSize: '0.94rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {cat.name}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#7b5b3c', marginTop: '2px' }}>
                          {count} món đang phục vụ
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCategoryId(cat.id);
                            setEditingCategoryName(cat.name);
                          }}
                          style={{
                            padding: '6px',
                            borderRadius: '8px',
                            color: '#DB9558',
                            background: '#FCF9EA',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                          title="Chỉnh sửa tên danh mục"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (count > 0 && !window.confirm(`Danh mục "${cat.name}" đang có ${count} món. Bạn có chắc muốn xóa danh mục này không?`)) {
                              return;
                            }
                            deleteCategory(cat.id);
                            if (selectedCatId === cat.id) setSelectedCatId('all');
                          }}
                          style={{
                            padding: '6px',
                            borderRadius: '8px',
                            color: '#dc2626',
                            background: '#fef2f2',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                          title="Xóa danh mục"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </>
                  )}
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
            border: '1px solid #A8BBA3',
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
                  border: '1px solid #A8BBA3',
                  background: '#FCF9EA',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, color: '#533416', fontSize: '0.92rem' }}>{top.name}</div>
                  <div style={{ fontSize: '0.74rem', color: '#7b5b3c', marginTop: '2px' }}>
                    Áp dụng cho {top.count} món
                  </div>
                </div>
                <span
                  style={{
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    color: '#DB9558',
                    background: '#FCF9EA',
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
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>
                {editingItem ? 'Chỉnh Sửa Món Ăn' : 'Thêm Món Mới'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ padding: '20px', maxHeight: '72vh', overflowY: 'auto' }}>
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

                {/* Phần quản lý Topping / Món thêm */}
                <div
                  className="form-group"
                  style={{
                    background: '#FCF9EA',
                    border: '1px solid #A8BBA3',
                    borderRadius: '14px',
                    padding: '14px',
                  }}
                >
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#533416', marginBottom: '10px' }}>
                    <Sparkles size={14} color="#DB9558" />
                    <span>Topping / Món thêm kèm theo ({toppings.length})</span>
                  </label>

                  {toppings.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                      {toppings.map(top => (
                        <div
                          key={top.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            padding: '7px 10px',
                            borderRadius: '10px',
                            background: '#ffffff',
                            border: '1px solid #A8BBA3',
                          }}
                        >
                          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#533416' }}>
                            {top.name}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span
                              style={{
                                fontSize: '0.8rem',
                                fontWeight: 800,
                                color: '#DB9558',
                                background: '#FCF9EA',
                                padding: '2px 8px',
                                borderRadius: '999px',
                              }}
                            >
                              +{formatVND(top.price)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveToppingItem(top.id)}
                              style={{
                                padding: '4px',
                                borderRadius: '6px',
                                color: '#dc2626',
                                background: '#fef2f2',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                              title="Xóa topping này"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.78rem', color: '#7b5b3c', marginBottom: '10px' }}>
                      Chưa có topping nào cho món này. Thêm topping ở bên dưới.
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      value={newToppingName}
                      onChange={e => setNewToppingName(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddToppingItem();
                        }
                      }}
                      className="form-input"
                      placeholder="Tên topping (VD: Trứng lòng đào, Thêm thịt...)"
                      style={{ flex: '1 1 180px', padding: '7px 10px', fontSize: '0.82rem' }}
                    />
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={newToppingPrice}
                      onChange={e => setNewToppingPrice(Number(e.target.value))}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddToppingItem();
                        }
                      }}
                      className="form-input"
                      placeholder="Giá (VNĐ)"
                      style={{ width: '115px', padding: '7px 10px', fontSize: '0.82rem' }}
                    />
                    <button
                      type="button"
                      onClick={handleAddToppingItem}
                      className="btn btn-primary btn-sm"
                      style={{ padding: '7px 12px', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                    >
                      <Plus size={14} /> Thêm
                    </button>
                  </div>
                </div>

                {/* Phần Combo món ăn (Món đi kèm trong combo) */}
                <div
                  className="form-group"
                  style={{
                    background: '#f5f8f1',
                    border: '1px solid #97A87A',
                    borderRadius: '14px',
                    padding: '14px',
                  }}
                >
                  <label
                    className="form-label"
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#4d603d', marginBottom: '10px' }}
                  >
                    <Package size={14} color="#687d56" />
                    <span>Combo món ăn / Thành phần đi kèm ({comboItems.length} món)</span>
                  </label>

                  {comboItems.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                      {comboItems.map(cb => (
                        <div
                          key={cb.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            padding: '7px 10px',
                            borderRadius: '10px',
                            background: '#ffffff',
                            border: '1px solid #97A87A',
                          }}
                        >
                          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#533416' }}>
                            {cb.name}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={() => handleUpdateComboQty(cb.id, -1)}
                              style={{
                                width: '24px',
                                height: '24px',
                                borderRadius: '6px',
                                background: '#FCF9EA',
                                color: '#4d603d',
                                fontWeight: 800,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                              title="Giảm số lượng"
                            >
                              -
                            </button>
                            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#4d603d', minWidth: '24px', textAlign: 'center' }}>
                              x{cb.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateComboQty(cb.id, 1)}
                              style={{
                                width: '24px',
                                height: '24px',
                                borderRadius: '6px',
                                background: '#FCF9EA',
                                color: '#4d603d',
                                fontWeight: 800,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                              title="Tăng số lượng"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveComboItem(cb.id)}
                              style={{
                                padding: '4px',
                                borderRadius: '6px',
                                color: '#dc2626',
                                background: '#fef2f2',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginLeft: '2px',
                              }}
                              title="Xóa khỏi combo"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.78rem', color: '#5f724f', marginBottom: '10px' }}>
                      Chưa thiết lập combo. Chọn món có sẵn trong thực đơn hoặc nhập tên món kèm để tạo combo.
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <select
                        value={selectedComboMenuId}
                        onChange={e => {
                          setSelectedComboMenuId(e.target.value);
                          if (e.target.value) setCustomComboName('');
                        }}
                        className="form-select"
                        style={{ flex: '1 1 200px', padding: '7px 10px', fontSize: '0.82rem', background: '#ffffff' }}
                      >
                        <option value="">-- Chọn món có sẵn trong menu --</option>
                        {menuItems
                          .filter(m => m.id !== editingItem?.id)
                          .map(m => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({formatVND(m.price)})
                            </option>
                          ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={comboItemQty}
                        onChange={e => setComboItemQty(Math.max(1, Number(e.target.value) || 1))}
                        className="form-input"
                        style={{ width: '74px', padding: '7px 10px', fontSize: '0.82rem', background: '#ffffff' }}
                        title="Số lượng trong combo"
                      />
                      <button
                        type="button"
                        onClick={handleAddComboItem}
                        className="btn btn-primary btn-sm"
                        style={{ padding: '7px 12px', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                      >
                        <Plus size={14} /> Thêm combo
                      </button>
                    </div>
                    <input
                      type="text"
                      value={customComboName}
                      onChange={e => {
                        setCustomComboName(e.target.value);
                        if (e.target.value.trim()) setSelectedComboMenuId('');
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddComboItem();
                        }
                      }}
                      className="form-input"
                      placeholder="Hoặc nhập tên món kèm tùy chỉnh (VD: 1 Khoai tây chiên, 1 Coca-Cola...)"
                      style={{ padding: '7px 10px', fontSize: '0.82rem', background: '#ffffff' }}
                    />
                  </div>
                </div>

                {/* Phần Ghi chú & Cảnh báo dị ứng */}
                <div
                  className="form-group"
                  style={{
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    borderRadius: '14px',
                    padding: '14px',
                  }}
                >
                  <label
                    className="form-label"
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#991b1b', marginBottom: '8px' }}
                  >
                    <AlertTriangle size={14} color="#dc2626" />
                    <span>Cảnh báo thành phần có thể gây dị ứng</span>
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                    {COMMON_ALLERGENS.map(allergen => {
                      const active = allergens.includes(allergen);
                      return (
                        <button
                          key={allergen}
                          type="button"
                          onClick={() => handleToggleAllergen(allergen)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: '999px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            border: active ? '1.5px solid #dc2626' : '1px solid #fca5a5',
                            background: active ? '#dc2626' : '#ffffff',
                            color: active ? '#ffffff' : '#991b1b',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          {allergen}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={allergyNote}
                    onChange={e => setAllergyNote(e.target.value)}
                    className="form-textarea"
                    style={{ background: '#ffffff', borderColor: '#fca5a5', fontSize: '0.82rem' }}
                    placeholder="Ghi chú cảnh báo dị ứng chi tiết (VD: Nước dùng hầm từ tôm khô, có chứa đậu phộng rang, sữa tươi...)"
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
