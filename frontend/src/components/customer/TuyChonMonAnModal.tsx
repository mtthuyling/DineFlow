import React, { useState } from 'react';
import { MenuItem, SizeOption, ToppingOption, OrderItem } from '../../types';
import { formatVND } from '../../utils/dinhDang';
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
  const [removedIngredients, setRemovedIngredients] = useState<string[]>([]);
  const [note, setNote] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);

  const basePrice = item.price;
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

  const handleToggleRemovedIngredient = (ing: string) => {
    setRemovedIngredients(prev =>
      prev.includes(ing) ? prev.filter(i => i !== ing) : [...prev, ing]
    );
  };

  const handleSubmit = () => {
    onAddToCart({
      menuItemId: item.id,
      name: item.name,
      price: unitPrice,
      quantity,
      selectedSize,
      selectedToppings,
      removedIngredients,
      note,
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
            src={item.image}
            alt={item.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <button
            onClick={onClose}
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              width: '34px',
              height: '34px',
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
            <div style={{ marginTop: '8px', fontSize: '1.2rem', fontWeight: 800, color: 'var(--primary)' }}>
              {formatVND(item.price)}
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
                        {sz.name}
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

          {/* Bỏ nguyên liệu */}
          {item.ingredients.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '8px', color: '#0f172a' }}>
                TÙY CHỈNH NGUYÊN LIỆU (Bấm để bỏ bớt)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {item.ingredients.map((ing) => {
                  const isRemoved = removedIngredients.includes(ing);
                  return (
                    <button
                      key={ing}
                      type="button"
                      onClick={() => handleToggleRemovedIngredient(ing)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 'var(--radius-full)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        border: isRemoved ? '1.5px solid #ef4444' : '1px solid var(--border-light)',
                        background: isRemoved ? '#fef2f2' : '#f8fafc',
                        color: isRemoved ? '#ef4444' : 'var(--text-main)',
                        textDecoration: isRemoved ? 'line-through' : 'none',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {isRemoved ? `✕ Bỏ ${ing}` : ing}
                    </button>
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
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Ít cay, nhiều đá, nước dùng trong, không bột ngọt..."
              className="form-textarea"
              style={{ fontSize: '0.85rem' }}
            />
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
              onClick={() => setQuantity(q => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              style={{
                width: '32px',
                height: '32px',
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
              onClick={() => setQuantity(q => q + 1)}
              style={{
                width: '32px',
                height: '32px',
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
            onClick={handleSubmit}
            className="btn btn-primary"
            style={{ flex: 1, marginLeft: '14px', borderRadius: 'var(--radius-full)' }}
          >
            Thêm vào giỏ • {formatVND(totalPrice)}
          </button>
        </div>
      </div>
    </div>
  );
};
