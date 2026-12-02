import React, { useState } from 'react';
import { MenuItem } from '../../types';
import { DISH_FALLBACK_IMAGE, formatVND, getDiscountedPrice } from '../../utils/dinhDang';
import { Plus, Sparkles, Camera } from 'lucide-react';

interface TheMonAnProps {
  item: MenuItem;
  onSelectItem: (item: MenuItem) => void;
  onEditImage?: (item: MenuItem) => void;
}

export const TheMonAn: React.FC<TheMonAnProps> = ({ item, onSelectItem, onEditImage }) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);

  const isActive = isHovered || isPressed;
  const hasDiscount = typeof item.discountPercent === 'number' && item.discountPercent > 0;
  const discountedPrice = getDiscountedPrice(item.price, item.discountPercent);

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setIsPressed(false);
      }}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onClick={() => {
        if (item.isAvailable) onSelectItem(item);
      }}
      style={{
        background: '#ffffff',
        borderRadius: '22px',
        padding: '14px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        opacity: item.isAvailable ? 1 : 0.65,
        cursor: item.isAvailable ? 'pointer' : 'not-allowed',
        border: isActive && item.isAvailable ? '1.5px solid #b86b43' : '1.5px solid #FCF9EA',
        boxShadow:
          isActive && item.isAvailable
            ? '0 10px 24px rgba(184, 107, 67, 0.14)'
            : '0 4px 14px rgba(83, 52, 22, 0.04)',
        transform: isActive && item.isAvailable ? 'translateY(-2px)' : 'none',
        transition: 'all 0.2s ease',
      }}
    >
      <div>
        {/* Khung ảnh món ăn bo tròn bên trong thẻ giống hình mẫu */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '205px',
            borderRadius: '16px',
            overflow: 'hidden',
            marginBottom: '14px',
            background: '#fdf5ec',
          }}
        >
          <img
            src={item.image || DISH_FALLBACK_IMAGE}
            alt={item.name}
            onError={e => {
              if (e.currentTarget.src !== DISH_FALLBACK_IMAGE) {
                e.currentTarget.src = DISH_FALLBACK_IMAGE;
              }
            }}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: isActive && item.isAvailable ? 'scale(1.03)' : 'scale(1)',
              transition: 'transform 0.35s ease',
            }}
            loading="lazy"
          />

          {/* Nhãn Nổi bật & Phần trăm giảm giá góc trái trên */}
          <div
            style={{
              position: 'absolute',
              top: '10px',
              left: '10px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: '5px',
            }}
          >
            {(item.isBestSeller || item.isNew) && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'linear-gradient(135deg, #e07b28, #DB9558)',
                  color: '#ffffff',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  boxShadow: '0 2px 8px rgba(219, 149, 88, 0.35)',
                }}
              >
                <Sparkles size={11} />
                <span>{item.isBestSeller ? 'Nổi bật' : 'Món mới'}</span>
              </span>
            )}

            {hasDiscount && (
              <span
                style={{
                  background: '#e11d48',
                  color: '#ffffff',
                  padding: '2px 10px',
                  borderRadius: '999px',
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  boxShadow: '0 2px 6px rgba(225, 29, 72, 0.3)',
                }}
              >
                -{item.discountPercent}%
              </span>
            )}
          </div>

          {/* Nút chỉnh sửa ảnh trực tiếp trên thẻ món ăn (Chỉ hiển thị cho Admin & Quản lý) */}
          {onEditImage && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onEditImage(item);
              }}
              style={{
                position: 'absolute',
                top: '10px',
                right: '10px',
                zIndex: 5,
                background: 'rgba(83, 52, 22, 0.78)',
                color: '#FCF9EA',
                border: '1px solid rgba(255, 246, 218, 0.5)',
                borderRadius: '999px',
                padding: '5px 10px',
                fontSize: '0.7rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                backdropFilter: 'blur(4px)',
                cursor: 'pointer',
              }}
              title="Đổi ảnh món ăn trực tiếp trên web"
            >
              <Camera size={12} />
              <span>Đổi ảnh</span>
            </button>
          )}

          {/* Trạng thái hết món */}
          {!item.isAvailable && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(38, 20, 12, 0.65)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '0.88rem',
                letterSpacing: '0.05em',
              }}
            >
              TẠM HẾT MÓN
            </div>
          )}
        </div>

        {/* Tên món & Mô tả */}
        <div>
          <h4
            style={{
              fontSize: '1.02rem',
              fontWeight: 800,
              color: isActive && item.isAvailable ? '#8c4f2b' : '#26140c',
              marginBottom: '6px',
              display: '-webkit-box',
              WebkitLineClamp: 1,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              transition: 'color 0.2s ease',
            }}
          >
            {item.name}
          </h4>
          <p
            style={{
              fontSize: '0.78rem',
              color: '#7b5b3c',
              marginBottom: '14px',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              lineHeight: 1.48,
              minHeight: '2.3em',
            }}
          >
            {item.description}
          </p>
        </div>
      </div>

      {/* Chân thẻ: GIÁ TIÊU CHUẨN / GIÁ KHUYẾN MÃI + Nút "+ Chọn món" đổi màu khi click/hover */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '8px',
          marginTop: '4px',
        }}
      >
        <div>
          <div
            style={{
              fontSize: '0.64rem',
              fontWeight: 800,
              color: '#a3897a',
              letterSpacing: '0.03em',
              textTransform: 'uppercase',
              marginBottom: '2px',
            }}
          >
            {hasDiscount ? 'GIÁ KHUYẾN MÃI' : 'GIÁ TIÊU CHUẨN'}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '1.04rem',
                fontWeight: 900,
                color: hasDiscount ? '#dc2626' : '#26140c',
                fontFamily: 'var(--font-sans)',
              }}
            >
              {formatVND(discountedPrice)}
            </span>
            {hasDiscount && (
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  color: '#a3897a',
                  textDecoration: 'line-through',
                }}
              >
                {formatVND(item.price)}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={!item.isAvailable}
          onClick={e => {
            e.stopPropagation();
            if (item.isAvailable) onSelectItem(item);
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '7px 14px',
            borderRadius: '999px',
            fontSize: '0.78rem',
            fontWeight: 700,
            background: isActive && item.isAvailable ? '#DB9558' : '#ffffff',
            color: isActive && item.isAvailable ? '#ffffff' : '#533416',
            border: isActive && item.isAvailable ? '1px solid #DB9558' : '1px solid #e6d3c1',
            boxShadow: isActive && item.isAvailable ? '0 4px 10px rgba(219, 149, 88, 0.25)' : 'none',
            transition: 'all 0.2s ease',
            whiteSpace: 'nowrap',
          }}
        >
          <Plus size={14} />
          <span>Chọn món</span>
        </button>
      </div>
    </div>
  );
};
