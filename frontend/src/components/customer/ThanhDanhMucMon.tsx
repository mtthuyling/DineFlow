import React from 'react';
import { Category } from '../../types';
import {
  UtensilsCrossed,
  Beef,
  Salad,
  Coffee,
  IceCream,
  Layers,
  Flame,
  Search,
  Filter,
} from 'lucide-react';

interface ThanhDanhMucMonProps {
  categories: Category[];
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  priceFilter: 'all' | 'under50' | '50to100' | 'above100';
  onPriceFilterChange: (f: 'all' | 'under50' | '50to100' | 'above100') => void;
}

export const ThanhDanhMucMon: React.FC<ThanhDanhMucMonProps> = ({
  categories,
  selectedCategoryId,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  priceFilter,
  onPriceFilterChange,
}) => {
  const getCategoryIcon = (iconName: string) => {
    switch (iconName) {
      case 'UtensilsCrossed': return <UtensilsCrossed size={16} />;
      case 'Beef': return <Beef size={16} />;
      case 'Salad': return <Salad size={16} />;
      case 'Coffee': return <Coffee size={16} />;
      case 'IceCream': return <IceCream size={16} />;
      case 'Layers': return <Layers size={16} />;
      case 'Flame': return <Flame size={16} />;
      default: return <UtensilsCrossed size={16} />;
    }
  };

  return (
    <div
      style={{
        background: '#ffffff',
        borderBottom: '1px solid var(--border-light)',
        padding: '12px 0 10px 0',
        position: 'sticky',
        top: 'var(--header-offset, var(--header-height))',
        zIndex: 40,
        boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
        transition: 'top 0.25s ease',
      }}
    >
      <div className="container">
        {/* Tìm kiếm & Lọc giá */}
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '10px' }}>
          <div
            style={{
              flex: 1,
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Search
              size={17}
              style={{ position: 'absolute', left: '12px', color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              placeholder="Tìm kiếm món ăn, đồ uống, phở bò, trà đào..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="form-input"
              style={{
                paddingLeft: '38px',
                height: '40px',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.88rem',
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Filter size={15} color="var(--text-muted)" />
            <select
              value={priceFilter}
              onChange={(e) => onPriceFilterChange(e.target.value as any)}
              className="form-select"
              style={{
                padding: '8px 12px',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.82rem',
                fontWeight: 600,
                width: 'auto',
                cursor: 'pointer',
              }}
            >
              <option value="all">Tất cả mức giá</option>
              <option value="under50">Dưới 50.000₫</option>
              <option value="50to100">50.000₫ - 100.000₫</option>
              <option value="above100">Trên 100.000₫</option>
            </select>
          </div>
        </div>

        {/* Thanh cuộn danh mục */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            overflowX: 'auto',
            paddingBottom: '4px',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          {categories.map((cat) => {
            const isSelected = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => onSelectCategory(cat.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.83rem',
                  fontWeight: isSelected ? 700 : 600,
                  whiteSpace: 'nowrap',
                  background: isSelected ? 'var(--primary-light)' : '#f8fafc',
                  color: isSelected ? 'var(--primary)' : 'var(--text-main)',
                  border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                  boxShadow: isSelected ? '0 2px 8px var(--primary-glow)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                {getCategoryIcon(cat.iconName)}
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
