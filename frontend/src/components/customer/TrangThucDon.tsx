import React, { useMemo, useState } from 'react';
import { Camera, Clock, Phone, Plus, QrCode, Search, Sparkles } from 'lucide-react';
import type { Branch, Category, MenuItem } from '../../types';
import { DISH_FALLBACK_IMAGE, formatVND, getDiscountedPrice } from '../../utils/dinhDang';
import { DineFlowLogo } from '../common/DineFlowLogo';
import './TrangThucDon.css';

interface TrangThucDonProps {
  branches: Branch[];
  categories: Category[];
  menuItems: MenuItem[];
  hasBoundTable: boolean;
  tableName: string;
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  priceFilter: 'all' | 'under50' | '50to100' | 'above100';
  onPriceFilterChange: (f: 'all' | 'under50' | '50to100' | 'above100') => void;
  onSelectItem: (item: MenuItem) => void;
  onOpenQr: () => void;
  onEditImage?: (item: MenuItem) => void;
}

type SortKey = 'featured' | 'price_asc' | 'price_desc' | 'name_asc';

export const TrangThucDon: React.FC<TrangThucDonProps> = ({
  branches,
  categories,
  menuItems,
  hasBoundTable,
  tableName,
  selectedCategoryId,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  priceFilter,
  onPriceFilterChange,
  onSelectItem,
  onOpenQr,
  onEditImage,
}) => {
  const [sortBy, setSortBy] = useState<SortKey>('featured');

  const activeCategories = useMemo(
    () => categories.filter(c => c.active).sort((a, b) => a.displayOrder - b.displayOrder),
    [categories],
  );

  const countByCategory = useMemo(() => {
    const map = new Map<string, number>();
    map.set('cat-all', menuItems.length);
    for (const item of menuItems) {
      map.set(item.categoryId, (map.get(item.categoryId) ?? 0) + 1);
    }
    return map;
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase();
    const list = menuItems.filter(item => {
      if (selectedCategoryId !== 'cat-all' && item.categoryId !== selectedCategoryId) {
        return false;
      }
      if (q) {
        const match = `${item.name} ${item.description}`.toLocaleLowerCase().includes(q);
        if (!match) return false;
      }
      if (priceFilter === 'under50' && item.price >= 50000) return false;
      if (priceFilter === '50to100' && (item.price < 50000 || item.price > 100000)) return false;
      if (priceFilter === 'above100' && item.price <= 100000) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name, 'vi');
      // Nổi bật: ưu tiên BestSeller -> Mới -> Còn hàng
      const score = (m: MenuItem) =>
        (m.isAvailable ? 100 : 0) + (m.isBestSeller ? 20 : 0) + (m.isNew ? 10 : 0);
      return score(b) - score(a);
    });
  }, [menuItems, selectedCategoryId, searchQuery, priceFilter, sortBy]);

  return (
    <section className="df-menu-page">
      <div className="container">
        {/* Header Thực Đơn chuẩn bố cục mẫu OTTO */}
        <header className="df-menu-header">
          <div>
            <h1 className="df-menu-title">Thực Đơn Ẩm Thực Việt</h1>
            <p className="df-menu-subtitle">
              Lựa chọn món ngon yêu thích và tùy chỉnh kích cỡ, topping theo khẩu vị của bạn
            </p>
          </div>
          {hasBoundTable ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '999px',
                background: 'var(--primary)',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'default',
                userSelect: 'none',
                boxShadow: '0 3px 10px var(--primary-glow)',
              }}
              title="Bàn đã cố định theo mã QR — Liên hệ nhân viên nếu cần chuyển hoặc gộp bàn"
            >
              <QrCode size={14} />
              <span>{tableName}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenQr}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '999px',
                border: 'none',
                background: 'var(--primary)',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 3px 10px var(--primary-glow)',
              }}
            >
              <QrCode size={14} />
              <span>Quét mã QR</span>
            </button>
          )}
        </header>

        {/* Thanh tìm kiếm & 2 dropdown Khoảng giá / Sắp xếp */}
        <div className="df-menu-toolbar">
          <div className="df-menu-search-wrap">
            <Search size={16} className="df-menu-search-icon" />
            <input
              type="text"
              className="df-menu-search-input"
              placeholder="Tìm món (ví dụ: phở bò, cơm gà, gỏi cuốn, trà đào...)"
              value={searchQuery}
              onChange={e => onSearchChange(e.target.value)}
            />
          </div>

          <div className="df-menu-selects">
            <select
              className="df-menu-select"
              aria-label="Lọc theo khoảng giá"
              value={priceFilter}
              onChange={e =>
                onPriceFilterChange(e.target.value as 'all' | 'under50' | '50to100' | 'above100')
              }
            >
              <option value="all">Khoảng giá: Tất cả</option>
              <option value="under50">Khoảng giá: Dưới 50.000₫</option>
              <option value="50to100">Khoảng giá: 50.000₫ – 100.000₫</option>
              <option value="above100">Khoảng giá: Trên 100.000₫</option>
            </select>

            <select
              className="df-menu-select"
              aria-label="Sắp xếp món ăn"
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SortKey)}
            >
              <option value="featured">Sắp xếp: Nổi bật</option>
              <option value="price_asc">Sắp xếp: Giá thấp → cao</option>
              <option value="price_desc">Sắp xếp: Giá cao → thấp</option>
              <option value="name_asc">Sắp xếp: Tên A → Z</option>
            </select>
          </div>
        </div>

        {/* Danh mục món ăn kèm số lượng */}
        <div className="df-menu-cats" role="tablist" aria-label="Danh mục món ăn">
          {activeCategories.map(cat => {
            const count = countByCategory.get(cat.id) ?? 0;
            const isActive = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`df-menu-cat-pill ${isActive ? 'df-menu-cat-pill-active' : ''}`}
                onClick={() => onSelectCategory(cat.id)}
              >
                {cat.name} ({count})
              </button>
            );
          })}
        </div>

        {/* Lưới 4 cột món ăn */}
        {filteredItems.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '64px 20px',
              background: '#ffffff',
              borderRadius: '20px',
              border: '1px solid #ebe6d7',
              color: 'var(--text-muted)',
            }}
          >
            <Search size={38} style={{ opacity: 0.35, marginBottom: 10 }} />
            <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 800, color: 'var(--text-main)' }}>
              Không tìm thấy món ăn phù hợp
            </h3>
            <p style={{ margin: 0, fontSize: 13.5 }}>
              Hãy thử từ khóa khác hoặc chọn lại danh mục &amp; khoảng giá.
            </p>
          </div>
        ) : (
          <div className="df-menu-grid">
            {filteredItems.map(item => {
              const hasDiscount = typeof item.discountPercent === 'number' && item.discountPercent > 0;
              const finalPrice = getDiscountedPrice(item.price, item.discountPercent);

              return (
                <article
                  key={item.id}
                  className={`df-dish-card ${!item.isAvailable ? 'df-dish-card-soldout' : ''}`}
                >
                  <div className="df-dish-media">
                    <div
                      className="df-dish-img-box"
                      style={{ cursor: item.isAvailable ? 'pointer' : 'default' }}
                      onClick={() => item.isAvailable && onSelectItem(item)}
                    >
                      <img
                        src={item.image || DISH_FALLBACK_IMAGE}
                        alt={item.name}
                        className="df-dish-img"
                        loading="lazy"
                        onError={e => {
                          if (e.currentTarget.src !== DISH_FALLBACK_IMAGE) {
                            e.currentTarget.src = DISH_FALLBACK_IMAGE;
                          }
                        }}
                      />

                      <div className="df-dish-badges">
                        {item.isBestSeller && (
                          <span className="df-dish-badge-hot">
                            <Sparkles size={11} />
                            Nổi bật
                          </span>
                        )}
                        {hasDiscount && (
                          <span className="df-dish-badge-sale">-{item.discountPercent}%</span>
                        )}
                        {!item.isBestSeller && item.isNew && (
                          <span className="df-dish-badge-new">Món mới</span>
                        )}
                      </div>

                      {onEditImage && (
                        <button
                          type="button"
                          className="df-dish-edit-btn"
                          title="Chỉnh sửa ảnh món ăn"
                          onClick={e => {
                            e.stopPropagation();
                            onEditImage(item);
                          }}
                        >
                          <Camera size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="df-dish-body">
                    <h3 className="df-dish-name">{item.name}</h3>
                    <p className="df-dish-desc">{item.description}</p>

                    <div className="df-dish-footer">
                      <div className="df-dish-price-col">
                        <span className="df-dish-price-label">
                          {hasDiscount ? 'GIÁ KHUYẾN MÃI' : 'GIÁ TIÊU CHUẨN'}
                        </span>
                        <div className="df-dish-price-row">
                          <span className={`df-dish-price-main ${hasDiscount ? 'df-dish-price-sale' : ''}`}>
                            {formatVND(finalPrice)}
                          </span>
                          {hasDiscount && (
                            <span className="df-dish-price-old">{formatVND(item.price)}</span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="df-dish-add-btn"
                        disabled={!item.isAvailable}
                        aria-label={`Chọn ${item.name}`}
                        onClick={() => onSelectItem(item)}
                      >
                        <Plus size={15} />
                        <span className="df-dish-add-label">{item.isAvailable ? 'Chọn món' : 'Hết món'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer cuối trang Thực đơn giống mẫu OTTO */}
      <footer className="df-home-footer" style={{ marginTop: 36 }}>
        <div className="container">
          <div className="df-footer-grid">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <DineFlowLogo size={34} rounded="rounded" />
                <span style={{ fontSize: 17, fontWeight: 800, color: '#533416' }}>
                  Dine<span style={{ color: 'var(--primary)' }}>Flow</span>
                </span>
              </div>
              <p style={{ margin: 0, lineHeight: 1.65 }}>
                Tinh hoa ẩm thực Việt truyền thống kết hợp trải nghiệm gọi món QR thông minh tại bàn.
              </p>
            </div>
            <div>
              <h4 className="df-footer-heading">Hệ thống chi nhánh</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {branches.map(b => (
                  <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <strong style={{ color: 'var(--text-main)', fontSize: 12.5 }}>{b.name}</strong>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                      <Clock size={12} color="var(--primary)" /> {b.openHours} • <Phone size={12} color="var(--primary)" /> {b.phone}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="df-footer-bottom">
            <span>© {new Date().getFullYear()} DineFlow — Ẩm thực Việt Nam.</span>
            <span>Đặt món QR nhanh gọn • Phục vụ tận tâm</span>
          </div>
        </div>
      </footer>
    </section>
  );
};
