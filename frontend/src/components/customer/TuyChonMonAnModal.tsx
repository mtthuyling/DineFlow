import React, { useState } from 'react';
import { MenuItem, SizeOption, ToppingOption, OrderItem } from '../../types';
import { DISH_FALLBACK_IMAGE, formatVND, getDiscountedPrice } from '../../utils/dinhDang';
import { X, Plus, Minus, Check, AlertTriangle, Package } from 'lucide-react';

interface TuyChonMonAnModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onAddToCart: (orderItem: Omit<OrderItem, 'id' | 'status'>) => void;
}

export const TuyChonMonAnModal: React.FC<TuyChonMonAnModalProps> = ({ item, onClose, onAddToCart }) => {
  return item ? <MonAnForm key={item.id} item={item} onClose={onClose} onAddToCart={onAddToCart} /> : null;
};

const MonAnForm: React.FC<Omit<TuyChonMonAnModalProps, 'item'> & { item: MenuItem }> = ({ item, onClose, onAddToCart }) => {
  const [selectedSize, setSelectedSize] = useState<SizeOption | undefined>(item.sizes[0]);
  const [selectedToppings, setSelectedToppings] = useState<ToppingOption[]>([]);
  const [note, setNote] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);

  const hasDiscount = typeof item.discountPercent === 'number' && item.discountPercent > 0;
  const basePrice = getDiscountedPrice(item.price, item.discountPercent);
  const sizePrice = selectedSize ? selectedSize.price : 0;
  const toppingsPrice = selectedToppings.reduce((sum, top) => sum + top.price, 0);
  const unitPrice = basePrice + sizePrice + toppingsPrice;
  const totalPrice = unitPrice * quantity;

  const handleToggleTopping = (topping: ToppingOption) => {
    setSelectedToppings(prev =>
      prev.some(t => t.id === topping.id)
        ? prev.filter(t => t.id !== topping.id)
        : [...prev, topping]
    );
  };

  const handleSubmit = () => {
    if (!item.isAvailable) return;
    const safeQuantity = Math.min(50, Math.max(1, Math.floor(quantity)));
    onAddToCart({
      menuItemId: item.id,
      name: item.name,
      price: unitPrice,
      quantity: safeQuantity,
      selectedSize,
      selectedToppings,
      removedIngredients: [],
      note: note.trim().slice(0, 200),
    });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '520px', maxHeight: '92vh' }}
      >
        <div style={{ position: 'relative', width: '100%', height: '220px', flexShrink: 0 }}>
          <img
            src={item.image || DISH_FALLBACK_IMAGE}
            alt={item.name}
            onError={e => {
              if (e.currentTarget.src !== DISH_FALLBACK_IMAGE) {
                e.currentTarget.src = DISH_FALLBACK_IMAGE;
              }
            }}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ tùy chọn món ăn"
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              background: 'rgba(15, 23, 42, 0.65)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ overflowY: 'auto', padding: '20px' }}>
          <div style={{ marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
              {item.name}
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              {item.description}
            </p>
            <div style={{ marginTop: '8px', display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--primary)' }}>
                {formatVND(basePrice)}
              </span>
              {hasDiscount && (
                <>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-subtle)', textDecoration: 'line-through' }}>
                    {formatVND(item.price)}
                  </span>
                  <span style={{ fontSize: '0.74rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#fef2f2', color: '#dc2626' }}>
                    -{item.discountPercent}%
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Thành phần Combo món ăn */}
          {item.comboItems && item.comboItems.length > 0 && (
            <div
              style={{
                marginBottom: '18px',
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                background: '#f5f8f1',
                border: '1px solid #97A87A',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  color: '#4d603d',
                  marginBottom: '8px',
                }}
              >
                <Package size={15} color="#687d56" />
                <span>Combo bao gồm ({item.comboItems.length} món)</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {item.comboItems.map(cb => (
                  <div
                    key={cb.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.82rem',
                      color: '#533416',
                      padding: '4px 8px',
                      borderRadius: '8px',
                      background: '#ffffff',
                      border: '1px solid #dce5d2',
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{cb.name}</span>
                    <span style={{ fontWeight: 800, color: '#4d603d' }}>x{cb.quantity}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cảnh báo thành phần có thể gây dị ứng */}
          {((item.allergens && item.allergens.length > 0) || item.allergyNote) && (
            <div
              style={{
                marginBottom: '18px',
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                background: '#fef2f2',
                border: '1px solid #fecaca',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  color: '#b91c1c',
                  marginBottom: '6px',
                }}
              >
                <AlertTriangle size={15} color="#dc2626" />
                <span>Cảnh báo thành phần có thể gây dị ứng</span>
              </div>

              {item.allergens && item.allergens.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: item.allergyNote ? '8px' : '0' }}>
                  {item.allergens.map(allergen => (
                    <span
                      key={allergen}
                      style={{
                        padding: '3px 9px',
                        borderRadius: '999px',
                        background: '#ffffff',
                        border: '1px solid #fca5a5',
                        color: '#991b1b',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                      }}
                    >
                      {allergen}
                    </span>
                  ))}
                </div>
              )}

              {item.allergyNote && (
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#7f1d1d', lineHeight: 1.45 }}>
                  {item.allergyNote}
                </p>
              )}
            </div>
          )}

          {/* Chọn Size */}
          {item.sizes.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '8px', color: '#0f172a' }}>
                KÍCH CỠ / KHẨU PHẦN
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {item.sizes.map((sz) => {
                  const isChecked = selectedSize?.id === sz.id;
                  return (
                    <label
                      key={sz.id}
                      onClick={() => setSelectedSize(sz)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        borderRadius: 'var(--radius-md)',
                        border: isChecked ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                        background: isChecked ? '#FCF9EA' : '#ffffff',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <span style={{ fontSize: '0.88rem', fontWeight: isChecked ? 700 : 500 }}>
                        {sz.name.replace(/\s*\(\+[^)]+\)\s*$/, '').trim()}
                      </span>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: isChecked ? 'var(--primary)' : 'var(--text-muted)' }}>
                        {sz.price > 0 ? `+${formatVND(sz.price)}` : 'Tiêu chuẩn'}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Chọn Topping */}
          {item.toppings.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '8px', color: '#0f172a' }}>
                TOPPING / THÊM MÓN
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {item.toppings.map((top) => {
                  const isChecked = selectedToppings.some(t => t.id === top.id);
                  return (
                    <label
                      key={top.id}
                      onClick={() => handleToggleTopping(top)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        borderRadius: 'var(--radius-md)',
                        border: isChecked ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                        background: isChecked ? '#FCF9EA' : '#ffffff',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div
                          style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '4px',
                            border: isChecked ? 'none' : '1.5px solid #cbd5e1',
                            background: isChecked ? 'var(--primary)' : '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#ffffff',
                          }}
                        >
                          {isChecked && <Check size={13} strokeWidth={3} />}
                        </div>
                        <span style={{ fontSize: '0.88rem', fontWeight: isChecked ? 600 : 500 }}>
                          {top.name}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)' }}>
                        +{formatVND(top.price)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Ghi chú bếp */}
          <div style={{ marginBottom: '10px' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px', color: '#0f172a' }}>
              GHI CHÚ ĐẶC BIỆT CHO BẾP
            </div>
            <textarea
              rows={2}
              value={note}
              maxLength={200}
              aria-label="Ghi chú đặc biệt cho bếp"
              onChange={(e) => setNote(e.target.value.slice(0, 200))}
              placeholder="Ví dụ: Ít cay, nhiều đá, nước dùng trong, không bột ngọt..."
              className="form-textarea"
              style={{ fontSize: '0.85rem' }}
            />
            <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', textAlign: 'right', marginTop: '4px' }}>
              {note.length}/200 ký tự
            </div>
          </div>
        </div>

        <div
          className="modal-footer"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            background: '#ffffff',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              border: '1px solid var(--border-light)',
              borderRadius: 'var(--radius-full)',
              background: '#f8fafc',
              padding: '2px',
            }}
          >
            <button
              type="button"
              onClick={() => setQuantity(q => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              aria-label="Giảm số lượng món"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Minus size={15} />
            </button>
            <span style={{ minWidth: '32px', textAlign: 'center', fontWeight: 800, fontSize: '0.95rem' }}>
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity(q => Math.min(50, q + 1))}
              disabled={quantity >= 50}
              aria-label="Tăng số lượng món"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Plus size={15} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!item.isAvailable}
            className="btn btn-primary"
            style={{ flex: 1, marginLeft: '14px', borderRadius: 'var(--radius-full)' }}
          >
            {item.isAvailable ? `Thêm vào giỏ • ${formatVND(totalPrice)}` : 'Món đã tạm hết'}
          </button>
        </div>
      </div>
    </div>
  );
};
