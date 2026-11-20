import React from 'react';
import { MenuItem } from '../../types';
import { formatVND } from '../../utils/dinhDang';
import { Plus, Flame, Sparkles, Camera } from 'lucide-react';

interface TheMonAnProps {
  item: MenuItem;
  onSelectItem: (item: MenuItem) => void;
  onEditImage?: (item: MenuItem) => void;
}

export const TheMonAn: React.FC<TheMonAnProps> = ({ item, onSelectItem, onEditImage }) => {
  return (
    <div
      className="card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative',
        opacity: item.isAvailable ? 1 : 0.65,
        cursor: item.isAvailable ? 'pointer' : 'not-allowed',
      }}
      onClick={() => {
        if (item.isAvailable) onSelectItem(item);
      }}
    >
      {/* Ảnh món ăn */}
      <div style={{ position: 'relative', width: '100%', height: '170px', overflow: 'hidden' }}>
        <img
          src={item.image}
          alt={item.name}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transition: 'transform 0.3s ease',
          }}
          loading="lazy"
        />

        {/* Nhãn đặc điểm */}
        <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
          {item.isBestSeller && (
            <span className="badge badge-tag-bestseller">
              <Flame size={12} /> Bán chạy
            </span>
          )}
          {item.isNew && (
            <span className="badge badge-tag-new">
              <Sparkles size={12} /> Món mới
            </span>
          )}
          {item.discountPercent && (
            <span
              style={{
                background: '#ef4444',
                color: '#ffffff',
                padding: '3px 8px',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.72rem',
                fontWeight: 800,
              }}
            >
              -{item.discountPercent}%
            </span>
          )}
        </div>

        {/* Nút chỉnh sửa ảnh trực tiếp trên thẻ món ăn */}
        {onEditImage && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditImage(item);
            }}
            style={{
              position: 'absolute',
              top: '10px',
              right: '10px',
              zIndex: 5,
              background: 'rgba(61, 30, 18, 0.78)',
              color: '#FFEAD3',
              border: '1px solid rgba(255, 234, 211, 0.5)',
              borderRadius: 'var(--radius-full)',
              padding: '5px 10px',
              fontSize: '0.72rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backdropFilter: 'blur(4px)',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
            }}
            title="Đổi ảnh món ăn trực tiếp trên web"
          >
            <Camera size={13} />
            <span>Đổi ảnh</span>
          </button>
        )}

        {/* Trạng thái hết món */}
        {!item.isAvailable && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.65)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.9rem',
              letterSpacing: '0.05em',
            }}
          >
            TẠM HẾT MÓN
          </div>
        )}
      </div>

      {/* Thông tin món */}
      <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
        <div>
          <h4
            style={{
              fontSize: '1rem',
              fontWeight: 700,
              color: '#0f172a',
              marginBottom: '6px',
              display: '-webkit-box',
              WebkitLineClamp: 1,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {item.name}
          </h4>
          <p
            style={{
              fontSize: '0.8rem',
              color: 'var(--text-muted)',
              marginBottom: '10px',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              lineHeight: 1.4,
            }}
          >
            {item.description}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '8px' }}>
          <div>
            <span
              style={{
                fontSize: '1.05rem',
                fontWeight: 800,
                color: 'var(--primary)',
                fontFamily: 'var(--font-mono)',
                letterSpacing: '-0.03em',
              }}
            >
              {formatVND(item.price)}
            </span>
            {item.sizes.length > 1 && (
              <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', marginLeft: '4px' }}>
                (có chọn size)
              </span>
            )}
          </div>

          <button
            disabled={!item.isAvailable}
            onClick={(e) => {
              e.stopPropagation();
              if (item.isAvailable) onSelectItem(item);
            }}
            className="btn btn-primary btn-sm"
            style={{
              padding: '6px 12px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.8rem',
            }}
          >
            <Plus size={15} />
            <span>Thêm</span>
          </button>
        </div>
      </div>
    </div>
  );
};
